// © 2026 Stilledev. All rights reserved.
//
// The pre-launch gate.
//
// middleware.js is the security boundary: every other part of the pre-launch
// layer is presentation. That makes it the one file that must be tested rather
// than reviewed, and tested against the two failures that actually matter:
//
//   1. A visitor must not receive a restricted document. Not a redirect to it,
//      not a cached copy, not the bundle that renders it.
//   2. A visitor must receive the studio page intact. A gate that blacks out
//      the scene has not protected anything; it has broken the site.
//
// Run: node scripts/test-prelaunch-gate.mjs

import { readFileSync } from "node:fs";
import { createSession, ROLE } from "../lib/session.mjs";
import { verifySessionEdge } from "../lib/session-edge.mjs";

process.env.STILLEDEV_SESSION_SECRET = "test-secret-that-is-at-least-32-chars-long";
process.env.STILLEDEV_PRELAUNCH_MODE = "locked";

const { default: middleware } = await import("../middleware.js");

// Flipping the last character of a base64url string is not a reliable tamper:
// 43 characters carry 258 bits for 256 bits of data, so the final character's
// low bits are padding and several different characters decode to the same
// bytes. This flips a character in the middle of the mac instead, where every
// bit is significant.
function tamperMac(token) {
    const parts = token.split(".");
    const mac = parts[2];
    const at = Math.floor(mac.length / 2);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const current = alphabet.indexOf(mac[at]);
    const next = alphabet[(current + 1) % alphabet.length];
    parts[2] = mac.slice(0, at) + next + mac.slice(at + 1);
    return parts.join(".");
}

let pass = 0;
const failures = [];

function check(name, condition, detail) {
    if (condition) {
        pass += 1;
    } else {
        failures.push(detail ? `${name} — ${detail}` : name);
    }
}

// A minimal stand-in for the edge Request. middleware.js uses exactly four
// things from it: url, headers.get, cookies.get and method.
function request(pathname, options = {}) {
    const headers = new Map(Object.entries(options.headers || {}));
    const cookies = new Map();
    for (const [key, value] of Object.entries(options.cookies || {})) cookies.set(key, value);
    return {
        url: `https://stilledev.se${pathname}`,
        method: options.method || "GET",
        headers: { get: name => headers.get(name.toLowerCase()) ?? headers.get(name) ?? null },
        cookies: { get: name => cookies.get(name) },
    };
}

const HTML = { accept: "text/html,application/xhtml+xml" };

// middleware passes a restricted document through fetch() to index.html. There
// is no network in the test, so a stub answers with the shell. What matters is
// that the call happens at all, and that the response is marked uncacheable.
const fetched = [];
globalThis.fetch = async url => {
    fetched.push(String(url));
    // Deliberately carries framing headers a real HTTP response would have.
    // They describe the fetched bytes, not the bytes middleware will send, so
    // copying them would truncate or double-decode the teaser.
    return new Response("<!doctype html><title>teaser</title>", {
        status: 200,
        headers: {
            "content-type": "text/html",
            "content-encoding": "gzip",
            "content-length": "12",
        },
    });
};

async function run(pathname, options = {}) {
    fetched.length = 0;
    return middleware(request(pathname, options));
}

/* ------------------------------------------------------------------ *
 * The gate runs on the edge, so it cannot use node:crypto. These assert that
 * the Web Crypto verifier agrees with the node:crypto authority — the whole
 * point of having two implementations is that this test proves they match.
 * ------------------------------------------------------------------ */

{
    const secret = process.env.STILLEDEV_SESSION_SECRET;
    const token = createSession();

    check("the edge verifier accepts a token the authority minted",
        (await verifySessionEdge(token)) !== null);

    check("the edge verifier rejects a tampered mac",
        (await verifySessionEdge(tamperMac(token))) === null);

    check("the edge verifier rejects a wrong-shaped token",
        (await verifySessionEdge("not-a-token")) === null);

    check("the edge verifier rejects an empty token",
        (await verifySessionEdge("")) === null);

    check("the edge verifier rejects a missing token",
        (await verifySessionEdge(undefined)) === null);

    // A token minted 31 days ago is outside the window; 29 days is inside.
    const day = 24 * 60 * 60 * 1000;
    const old = createSession(Date.now() - 31 * day);
    check("the edge verifier rejects an expired token",
        (await verifySessionEdge(old)) === null);

    const fresh = createSession(Date.now() - 29 * day);
    check("the edge verifier accepts a token inside the window",
        (await verifySessionEdge(fresh)) !== null);

    // A token from the future is a forged clock, not a long session.
    const future = createSession(Date.now() + 60 * 60 * 1000);
    check("the edge verifier rejects a future-dated token",
        (await verifySessionEdge(future)) === null);

    // The secret must be present and long enough, and the failure must be a
    // refusal rather than a throw that would take the whole gate down.
    const held = secret;
    process.env.STILLEDEV_SESSION_SECRET = "too-short";
    check("a short secret fails closed, not open",
        (await verifySessionEdge(token)) === null);
    process.env.STILLEDEV_SESSION_SECRET = "";
    check("a missing secret fails closed",
        (await verifySessionEdge(token)) === null);
    process.env.STILLEDEV_SESSION_SECRET = held;
}

/* ------------------------------------------------------------------ *
 * The teaser must survive
 * ------------------------------------------------------------------ */

{
    const r = await run("/", { headers: HTML });
    check("the landing page passes through untouched", r === undefined || r === null,
        r ? `got status ${r.status}` : "");

    // The studio page needs these to render at all. If any of them is gated the
    // visitor gets a black screen, which is worse than any leak.
    for (const prefix of [
        "/assets/css/stilledev-prelaunch.css",
        "/assets/js/app.1780406240914.js",
        "/assets/js/stilledev-prelaunch.js",
        "/assets/shaders/some.glsl",
        "/assets/geometry/home/jellyfish.bin",
        "/assets/data/uil.1780406240914.json",
        "/assets/music/theme.mp3",
        "/assets/video/loop.mp4",
        "/assets/images/home/ao.jpg",
        "/assets/fonts/NBArchitektStd-Regular-export/NBArchitektStd-Regular.woff2",
    ]) {
        const res = await run(prefix);
        check(`the scene keeps ${prefix}`, res === undefined || res === null,
            res ? `status ${res.status}` : "");
    }
}

/* ------------------------------------------------------------------ *
 * A failed teaser fetch must still be the teaser
 * ------------------------------------------------------------------ */

{
    // The restricted branch fetches the landing page from our own origin and
    // returns it. That call is a network call, and it failed once in testing:
    // the visitor got a 503 that said "gate error" instead of the landing page.
    // Worse, the middleware's outer catch only re-serves paths in the public
    // list, so a restricted document that threw produced that 503 rather than
    // the teaser. The branch now has its own fallback, and it is checked here
    // by making fetch fail.
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
    const res = await run("/oliver-stille", { headers: HTML });
    globalThis.fetch = realFetch;

    check("a restricted document still gets a teaser when the fetch fails",
        res instanceof Response && res.status === 200,
        res instanceof Response ? `status ${res.status}` : "passed through");
    if (res instanceof Response) {
        const body = await res.text();
        check("  …and the fallback names the release rather than an error",
            /Release date 01-01-27/.test(body) && !/gate error/i.test(body));
        check("  …and is still never cached",
            (res.headers.get("cache-control") || "").includes("no-store"));
        check("  …and is still never indexed",
            (res.headers.get("x-robots-tag") || "").includes("noindex"));
    }
}

/* ------------------------------------------------------------------ *
 * The legal centre is public in full
 * ------------------------------------------------------------------ */

for (const pathname of ["/legal", "/legal/privacy", "/legal/terms", "/legal/cookies", "/_legal/scene/en/terms.html"]) {
    const res = await run(pathname, { headers: HTML });
    check(`legal is open: ${pathname}`, res === undefined || res === null,
        res ? `status ${res.status}` : "");
}

/* ------------------------------------------------------------------ *
 * Retired discovery pages leave cleanly instead of becoming SPA aliases
 * ------------------------------------------------------------------ */

for (const pathname of [
    "/oliver-stille/about", "/oliver-stille/about/", "/oliver-stille-about.html",
    "/create-website", "/create-website/", "/create-website.html",
    "/skapa-hemsida", "/skapa-hemsida/", "/skapa-hemsida.html",
]) {
    const res = await run(pathname, { headers: HTML });
    check(`retired page redirects home without a config lookup: ${pathname}`,
        res instanceof Response && res.status === 308 && res.headers.get("location") === "/" && fetched.length === 0,
        res ? `status ${res.status}` : "request reached origin");
}

for (const pathname of [
    "/oliver-stille", "/oliver-stille/experiment/secret", "/oliver-stille/project/custom-websites", "/oliver-stille/project/quick-fixes",
    "/assets/js/oliver-profile/index.js", "/assets/video/budai-showcase.mp4",
    "/assets/meta/stillemaklarna-social.jpg",
]) {
    const res = await run(pathname, { headers: HTML });
    check(`overlapping public prefixes do not expose Labs: ${pathname}`,
        res instanceof Response,
        res ? `unexpected pass-through` : "request reached origin");
}

/* ------------------------------------------------------------------ *
 * The site opens itself, and the countdown leaves with the gate
 * ------------------------------------------------------------------ */

{
    // The owner's requirement, in his words: when the release date arrives the
    // whole site opens for everybody, with nothing done by hand. That is the
    // `auto` mode, and it is what production runs, so it is asserted against
    // the real clock rather than trusted to be configured correctly.
    const { isPreLaunch, releaseInfo, RELEASE_AT_ISO } = await import("../lib/release.mjs");
    const at = Date.parse(RELEASE_AT_ISO);

    const savedMode = process.env.STILLEDEV_PRELAUNCH_MODE;
    const savedAt = process.env.STILLEDEV_RELEASE_AT;
    process.env.STILLEDEV_PRELAUNCH_MODE = "auto";
    delete process.env.STILLEDEV_RELEASE_AT;

    check("auto mode is locked one second before the release",
        isPreLaunch(at - 1000) === true);
    check("auto mode is open at the release instant",
        isPreLaunch(at) === false, "the gate must not need a deploy to open");
    check("auto mode stays open afterwards",
        isPreLaunch(at + 86400000) === false);
    check("the client is told the site is open after the release",
        releaseInfo().preLaunch === false || Date.now() < at,
        "releaseInfo must agree with the gate");

    // And the countdown must not outlive the gate. A countdown still ticking on
    // an open site is the exact half-open state the release module exists to
    // prevent — so the client layer must stop at the release instant rather
    // than counting into negatives.
    const client = readFileSync(new URL("../assets/js/stilledev-prelaunch.js", import.meta.url), "utf8");
    // The page carries a standing clock again, so two things have to be true:
    // it stops with the layer (destroy() tears it down before anything else),
    // and the layer hands over at zero instead of counting into negatives.
    check("the clock leaves with the layer",
        /function destroy\(\) \{[\s\S]{0,160}?stopCountdown\(\)/.test(client) &&
        /function stopCountdown\(\) \{[\s\S]{0,400}?removeChild/.test(client));
    check("the layer hands over at zero rather than counting negatives",
        /Math\.max\(0,\s*state\.releaseAt - Date\.now\(\)\)/.test(client) ||
        /remaining <= 0/.test(client));
    check("the handover is scheduled on the release timestamp",
        /scheduleHandover\(state\.releaseAt\)/.test(client));

    if (savedMode === undefined) delete process.env.STILLEDEV_PRELAUNCH_MODE;
    else process.env.STILLEDEV_PRELAUNCH_MODE = savedMode;
    if (savedAt === undefined) delete process.env.STILLEDEV_RELEASE_AT;
    else process.env.STILLEDEV_RELEASE_AT = savedAt;
}

/* ------------------------------------------------------------------ *
 * Restricted content is absent, not merely hidden
 * ------------------------------------------------------------------ */

{
    for (let i = 1; i <= 16; i++) {
        const response = await run("/work/project-" + i, { headers: HTML });
        check("project " + i + " returns to the gated Work section",
            response.status === 307 && response.headers.get("location") === "/work?locked=1" &&
            response.headers.get("cache-control").includes("no-store"));
    }
    check("Project 01 is locked on direct navigation",
        (await run("/work/custom-websites", {headers:HTML}))?.headers.get("location")==="/work?locked=1");
    for(const id of ["scan","automate"]) for(const base of ["/work/","/oliver-stille/project/"])
        check("BudAI prelaunch "+base+id,(await run(base+id,{headers:HTML}))?.headers.get("location")==="/work?locked=1");
    check("Launch Check remains gated",(await run("/work/launch-check",{headers:HTML}))?.headers.get("location")==="/work?locked=1");
    check("Quick Fixes remains gated",(await run("/work/quick-fixes",{headers:HTML}))?.headers.get("location")==="/work?locked=1");
    const restrictedDocs = ["/ecosystem/", "/oliver-stille", "/oliver-stille/project/budai", "/work"];
    for (const pathname of restrictedDocs) {
        const res = await run(pathname, { headers: HTML });
        check(`restricted document is answered by the teaser: ${pathname}`, res instanceof Response && res.status === 200);
        if (res instanceof Response) {
            check(`  …and is never cached: ${pathname}`,
                (res.headers.get("cache-control") || "").includes("no-store"),
                res.headers.get("cache-control") || "(none)");
            check(`  …and is never indexed: ${pathname}`,
                (res.headers.get("x-robots-tag") || "").includes("noindex"));
        }
    }

    // The project bundles themselves. A 404 leaks less than a redirect.
    for (const pathname of [
        "/oliver-profile/chunks/index-BPvIB4yS.js",
        "/oliver-profile/index.html",
        "/oliver-profile/fonts/urbanist-400.woff2",
        "/ecosystem/app.js", "/ecosystem/style.css", "/ecosystem/index.html",
        "/oliver-profile/studio/brief.js",
        "/oliver-profile/studio/loom.mp4", "/oliver-profile/studio/pulse.mp4", "/oliver-profile/studio/quick-fixes.html",
        "/oliver-profile/studio/launch.jpg","/oliver-profile/studio/launch.mp4",
        "/oliver-profile/studio/entry.js",
        "/assets/video/budai-showcase.mp4",
        "/assets/meta/stillemaklarna-social.jpg",
    ]) {
        const res = await run(pathname, { headers: { accept: "text/css,*/*;q=0.1" } });
        check(`restricted binary is a bare 404: ${pathname}`, res instanceof Response && res.status === 404);
    }
    const rawVideo = await run("/assets/video/budai-showcase.mp4", { headers: HTML });
    check("opening the Labs video directly still gives a plain 404", rawVideo?.status === 404);

    // Framing headers belong to the fetched response, not to this one.
    const teaser = await run("/oliver-stille", { headers: HTML });
    if (teaser instanceof Response) {
        check("the teaser does not inherit content-length",
            teaser.headers.get("content-length") === null,
            String(teaser.headers.get("content-length")));
        check("the teaser does not inherit content-encoding",
            teaser.headers.get("content-encoding") === null,
            String(teaser.headers.get("content-encoding")));
        check("the teaser keeps its content-type",
            (teaser.headers.get("content-type") || "").includes("text/html"));
        check("the teaser is marked as gated",
            teaser.headers.get("x-stilledev-gate") === "prelaunch");
    }

    // A trailing slash must not be a bypass.
    const slash = await run("/oliver-stille/", { headers: HTML });
    check("a trailing slash is not a bypass", !(fetched.length === 0 && slash === undefined));
}

/* ------------------------------------------------------------------ *
 * Prefetch must not leak a restricted document
 * ------------------------------------------------------------------ */

{
    const originalFetch = globalThis.fetch;
    let teaserOptions;
    globalThis.fetch = async (url, options) => {
        teaserOptions = options;
        return Response.redirect("https://vercel.com/sso-api");
    };
    try {
        const answer = await run("/oliver-stille", {
            headers: { ...HTML, cookie: "preview-session=fixture" },
        });
        check("a protected preview redirect never becomes the Labs document",
            answer?.status === 200 && (await answer.text()).includes("Stilledev"));
        check("the teaser request carries its same-origin preview session without following redirects",
            teaserOptions?.headers.Cookie === "preview-session=fixture" && teaserOptions?.redirect === "manual");
    } finally {
        globalThis.fetch = originalFetch;
    }
}

{
    // Next.js and Chrome send this header when they speculatively fetch a page.
    const res = await run("/oliver-stille", {
        headers: { ...HTML, "next-router-prefetch": "1", purpose: "prefetch" },
    });
    check("a prefetch of a restricted page is answered by the teaser",
        res instanceof Response && res.status === 200);
    if (res instanceof Response) {
        check("  …and is uncacheable", (res.headers.get("cache-control") || "").includes("no-store"));
    }
}

/* ------------------------------------------------------------------ *
 * An authenticated developer receives the real site
 * ------------------------------------------------------------------ */

{
    const secret = process.env.STILLEDEV_SESSION_SECRET;
    const token = createSession();
    const res = await run("/oliver-stille", {
        headers: HTML,
        cookies: { stilledev_dev: token, stilledev_devmode: "1" },
    });
    check("a valid session with Devmode passes the gate", res === undefined || res === null,
        res ? `status ${res.status}` : "");

    // The owner's rule: the Labs page is Devmode-only. A signed-in owner
    // without the Devmode switch gets the teaser like any visitor.
    const noDev = await run("/oliver-stille", { headers: HTML, cookies: { stilledev_dev: token } });
    check("a session without Devmode does not open the Labs page",
        noDev instanceof Response && noDev.status === 200);

    const edgeRequest = new Request("https://www.stilledev.se/oliver-stille", {
        headers: { ...HTML, cookie: `stilledev_preview=1; stilledev_preview=0; stilledev_dev=${token}; stilledev_devmode=1` },
    });
    check("the Web Request cookie header is sufficient for the gated document",
        await middleware(edgeRequest) === undefined);

    // A session in public-preview mode is a visitor on purpose.
    const preview = await run("/oliver-stille", {
        headers: HTML,
        cookies: { stilledev_dev: token, stilledev_preview: "1" },
    });
    check("preview mode narrows a developer to a visitor",
        preview instanceof Response && preview.status === 200);
}

/* ------------------------------------------------------------------ *
 * Labs aliases and guest media
 * ------------------------------------------------------------------ */

{
    const token = createSession();
    const visitor = "/?labs=development";
    const cases = [
        ["visitor", {}, visitor],
        ["owner without the switch", { stilledev_dev: token }, visitor],
        ["switch without a session", { stilledev_devmode: "1" }, visitor],
        ["owner in preview", { stilledev_dev: token, stilledev_devmode: "1", stilledev_preview: "1" }, visitor],
        ["owner in Devmode", { stilledev_dev: token, stilledev_devmode: "1" }, "/oliver-stille"],
        ["owner with edge cookie objects", {
            stilledev_dev: { value: token }, stilledev_devmode: { value: "1" },
        }, "/oliver-stille"],
    ];
    for (const alias of ["/labs", "/labs/", "/labs.html"]) {
        for (const [label, cookies, destination] of cases) {
            const result = await run(alias, { headers: HTML, cookies });
            check(`${alias} routes ${label} to the right destination`,
                result?.status === 307 &&
                result.headers.get("location") === destination &&
                result.headers.get("cache-control")?.includes("no-store") &&
                result.headers.get("vary") === "Cookie");
        }
    }
    const staleRedirect = await run(visitor, {
        headers: HTML, cookies: { stilledev_dev: token, stilledev_devmode: "1" },
    });
    check("Devmode recovers a browser that cached the old permanent redirect",
        staleRedirect?.status === 307 && staleRedirect.headers.get("location") === "/oliver-stille");
    check("the legacy notice remains reachable by a visitor",
        await run(visitor, { headers: HTML }) === undefined);

    const originalFetch = globalThis.fetch;
    const originalUrl = process.env.SUPABASE_URL;
    const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = "https://labs-tests.invalid";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "local-test-value";
    const guest = createSession(Date.now(), { subject: "guest@example.com", role: ROLE.dev });
    const cookies = { stilledev_dev: guest };
    let rows = [{ expires_at: new Date(Date.now() + 60000).toISOString() }];
    globalThis.fetch = async (url, options) => {
        const path = new URL(url).pathname;
        if (path === "/rest/v1/site_config") return Response.json([]);
        if (path === "/rest/v1/dev_access") return Response.json(rows);
        return originalFetch(url, options);
    };
    try {
        const granted = await run("/labs", { headers: HTML, cookies });
        check("a granted guest can enter Labs", granted?.headers.get("location") === "/oliver-stille");
        const video = await run("/assets/video/budai-showcase.mp4", { headers: { accept: "video/*" }, cookies });
        check("a granted guest receives Labs video bytes", video === undefined);
        rows = [];
        const revoked = await run("/assets/video/budai-showcase.mp4", { headers: { accept: "video/*" }, cookies });
        check("a revoked guest receives no Labs video", revoked?.status === 404);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalUrl === undefined) delete process.env.SUPABASE_URL;
        else process.env.SUPABASE_URL = originalUrl;
        if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    }
}

/* ------------------------------------------------------------------ *
 * Forged sessions and broken config fail closed
 * ------------------------------------------------------------------ */

{
    const secret = process.env.STILLEDEV_SESSION_SECRET;

    const forged = await run("/oliver-stille", {
        headers: HTML,
        cookies: { stilledev_dev: "1700000000.abcdef.deadbeef" },
    });
    check("a forged session is refused", forged instanceof Response && forged.status === 200);

    const tampered = tamperMac(createSession());
    const res = await run("/oliver-stille", { headers: HTML, cookies: { stilledev_dev: tampered } });
    check("a tampered session is refused", res instanceof Response && res.status === 200);

    const empty = await run("/oliver-stille", { headers: HTML, cookies: { stilledev_dev: "" } });
    check("an empty session is refused", empty instanceof Response && empty.status === 200);
}

/* ------------------------------------------------------------------ *
 * After the release nothing is gated
 * ------------------------------------------------------------------ */

{
    process.env.STILLEDEV_PRELAUNCH_MODE = "live";
    const res = await run("/oliver-stille", { headers: HTML });
    check("once live, the profile is served like any other page", res === undefined || res === null,
        res ? `status ${res.status}` : "");

    const chunk = await run("/oliver-profile/chunks/index-BPvIB4yS.js", {});
    check("once live, the bundle is served", chunk === undefined || chunk === null);
    const labs = await run("/labs", { headers: HTML });
    check("Project 02 deep link opens the full project after launch",
        (await run("/work/custom-websites", {headers:HTML}))?.headers.get("location")==="/oliver-stille/project/custom-websites");
    check("Launch Check detail",(await run("/work/launch-check",{headers:HTML}))?.headers.get("location")==="/oliver-stille/project/launch-check");
    check("BudAI detail",(await run("/work/budai",{headers:HTML}))?.headers.get("location")==="/oliver-stille/project/budai");
    for(const id of ["scan","automate"]) for(const base of ["/work/","/oliver-stille/project/"])
        check("BudAI tool "+base+id,(await run(base+id,{headers:HTML}))?.headers.get("location")==="/ecosystem/?mode="+id);
    check("Quick Fixes direct link",(await run("/work/quick-fixes",{headers:HTML}))?.headers.get("location")==="/oliver-stille/project/quick-fixes");
    check("once live, visitors can use the Labs alias", labs?.headers.get("location") === "/oliver-stille");

    process.env.STILLEDEV_PRELAUNCH_MODE = "locked";
}

/* ------------------------------------------------------------------ *
 * The API is the middleware's own dependency and must never be gated
 * ------------------------------------------------------------------ */

{
    const res = await run("/api/release");
    check("/api/release is not gated", res === undefined || res === null);
}

/* ------------------------------------------------------------------ */

if (failures.length) {
    console.error(`\n${failures.length} failed, ${pass} passed\n`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}

console.log(`${pass} passed, 0 failed`);
