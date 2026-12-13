#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// Two things that were wrong in the admin panel, pinned so they cannot come
// back silently.
//
// 1. The panel called /api/auth/logout and /api/auth/preview, and neither
//    existed. Sign out left the cookie in place and reported a failure; Enter
//    Devmode did nothing at all. The routing that fixes it works through one
//    function answering three paths, so the two are found under names that do
//    not match their file — and the handler has to be able to tell which one
//    it is serving.
//
// 2. The panel's own description of a failure has to match what it will
//    actually see, because the owner reads that sentence and acts on it.

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { endpointName, ACTION_COOKIE } from "../lib/endpoint.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
    if (condition) {
        passed += 1;
        console.log(`  ok    ${label}${detail ? ` — ${detail}` : ""}`);
    } else {
        failed += 1;
        console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
    }
}

/* ---------------------------------------------------------------- *
 * The routing
 * ---------------------------------------------------------------- */

console.log("vercel.json");

const config = JSON.parse(read("vercel.json"));
const rewrites = config.rewrites || [];
const bySource = new Map(rewrites.map((rule) => [rule.source, rule.destination]));

check(
    "Sign out has a route",
    bySource.get("/api/auth/logout") === "/api/auth/session",
    bySource.get("/api/auth/logout") || "saknas",
);
check(
    "Devmode has a route",
    bySource.get("/api/auth/preview") === "/api/auth/session",
    bySource.get("/api/auth/preview") || "saknas",
);
// The owner typed /admin and got the landing page: the catch-all rewrite
// matched it, and a panel nobody can reach is a panel with no sign-in. The
// rule must sit in front of the catch-all, not merely exist somewhere.
check(
    "the panel has a route of its own, before the catch-all",
    bySource.get("/admin") === "/admin/index.html" &&
        bySource.get("/admin/") === "/admin/index.html" &&
        rewrites.findIndex((rule) => rule.source === "/admin") <
            rewrites.findIndex((rule) => String(rule.source).indexOf("(?") !== -1),
    bySource.get("/admin") || "saknas",
);
check("there are still no legacy routes", config.routes === undefined);
// The catch-all that serves the scene is /((?!api/).*) — it is allowed to
// point at index.html precisely because the negative lookahead means it can
// never match /api/. What must not exist is a rule that sends /api/ there.
check(
    "no rule sends /api/ to the site",
    !rewrites.some(
        (rule) =>
            String(rule.destination).includes("index.html") &&
            /^\/api\//.test(String(rule.source)),
    ),
);

/* ---------------------------------------------------------------- *
 * What the panel asks for must exist
 * ---------------------------------------------------------------- */

console.log("\nassets/js/stilledev-admin.js");

const panel = read("assets/js/stilledev-admin.js");
const called = [...new Set(panel.match(/["'](\/api\/[a-z/-]+)["']/g) || [])].map((quoted) =>
    quoted.slice(1, -1),
);
const handlers = new Set(
    read("scripts/test-function-count.mjs")
        .match(/\/api\/[a-z/-]+/g) || [],
);

check("the panel calls something", called.length > 0, called.length + " endpoints");
for (const endpoint of called) {
    const routed = bySource.has(endpoint) || handlers.has(endpoint);
    check(`  ${endpoint} resolves`, routed, routed ? "ja" : "ingen handler och ingen rewrite");
}

/* ---------------------------------------------------------------- *
 * The three-actions-one-file problem
 * ---------------------------------------------------------------- */

console.log("\nlib/endpoint.mjs");

const headers = (map) => ({ get: (name) => map[name.toLowerCase()] ?? null });

check("a direct call reads its own path", endpointName({ url: "/api/auth/session" }) === "session");
check("an absolute URL works too", endpointName({ url: "https://stilledev.se/api/auth/logout" }) === "logout");
check("a query string is not part of the name", endpointName({ url: "/api/auth/preview?preview=1" }) === "preview");
check(
    "a rewritten call reads the forwarded path",
    endpointName({ url: "/api/auth/session", headers: headers({ "x-invoke-path": "/api/auth/logout" }) }) === "logout",
);
check(
    "a second spelling is understood",
    endpointName({ url: "/api/auth/session", headers: headers({ "x-original-url": "/api/auth/preview" }) }) === "preview",
);
check(
    "an unrelated forwarded path cannot steer it",
    endpointName({ url: "/api/auth/session", headers: headers({ "x-invoke-path": "/api/health" }) }) === "session",
);
check("nothing at all is empty, not a guess", endpointName({}) === "");

// This is the one that actually runs in production. A rewrite is a reverse
// proxy, so the function is invoked at the destination and the URL says
// "session" for all three; no forwarded-path header is guaranteed to exist.
// The client states the action in a cookie, and that reading must win.
check(
    "a cookie names the action when the URL cannot",
    endpointName({ url: "/api/auth/session", headers: headers({ cookie: `${ACTION_COOKIE}=logout` }) }) === "logout",
);
check(
    "the cookie is found among other cookies",
    endpointName({ url: "/api/auth/session", headers: headers({ cookie: `a=1; ${ACTION_COOKIE}=preview; b=2` }) }) === "preview",
);
check(
    "an unknown cookie value cannot name an action",
    endpointName({ url: "/api/auth/session", headers: headers({ cookie: `${ACTION_COOKIE}=delete-everything` }) }) === "session",
);
check(
    "the cookie wins over the URL, which is the whole point",
    endpointName({ url: "/api/auth/session", headers: headers({ cookie: `${ACTION_COOKIE}=preview` }) }) === "preview",
);

/* ---------------------------------------------------------------- *
 * The session endpoint must gate everything it answers
 * ---------------------------------------------------------------- */

console.log("\nadmin panel");
check("the panel uses the same cookie name as the server", panel.includes('"stilledev_auth_action"'));
check("sign out states its action", /withAction\("logout"/.test(panel));
// The panel used to reach for the preview action, which could not turn
// devmode on for anybody: an owner was already treated as a developer by
// virtue of being signed in, and clearing a cookie nobody read changed
// nothing. It now writes the devmode cookie the layer actually reads.
check("devmode writes the flag the layer reads",
    /action: "devmode"/.test(panel) && /devmode: enabled/.test(panel),
    "clearing the preview cookie was a no-op for an owner");
check("devmode can be turned off again", /function leaveDevmode/.test(panel));
check("the panel says which mode the browser is in",
    /function renderMode/.test(panel) && /Devmode is ON/.test(panel));
check("the marker is cleared on the way out, success or failure",
    /function \(error\) \{ clear\(\); throw error; \}/.test(panel));
check("a failed sign-out does not claim it worked",
    !/catch\(function \(\) \{[^}]*showGate\("Signed out/.test(panel));

console.log("\napi/auth/session.mjs");

const session = read("api/auth/session.mjs");
check("sign out clears the session and both mode cookies",
    /\[COOKIE\.session, COOKIE\.preview, COOKIE\.devmode\]\.flatMap\(name => replaceAccessCookie\(name, "", expired\)\)/.test(session));
check("preview refuses an anonymous caller", /action === "preview"[\s\S]{0,120}!authenticated/.test(session));
// Devmode and preview are read as a conjunction: devmode opens the layer,
// preview shuts it. A browser holding both stayed gated while the panel
// said the site was open. Turning devmode on now clears preview in the
// same response.
check("entering devmode also ends the public preview",
    /cookies\.push\(\.\.\.replaceAccessCookie\(COOKIE\.preview, "", expired\)\)/.test(session),
    "devmode + preview = fortfarande gata, trots att panelen säger öppet");
check("the session route only calls the serializer it defines",
    !/serializeCookie\(/.test(session),
    "serializeCookie is not defined in this file — the devmode POST answered 500 and the cookie was never written");
check("every POST that is not one of the three is a 404", /return json\(404, \{ error: "not_found" \}\)/.test(session));
check("the body the panel sends is where the action now comes from",
    /const named = body && typeof body\.action === "string"/.test(session) &&
    /action = named/.test(session),
    "the dispatcher can only ever answer \"session\" for this path — Enter Devmode died on the 405");
check("the body is read once, at the top",
    (session.match(/readJsonBody\(/g) || []).length === 1,
    "every branch uses the same parsed body");


/* ---------------------------------------------------------------- *
 * The two additions
 * ---------------------------------------------------------------- *
 *
 * Both are new surface on an owner-only endpoint, so both get the same two
 * questions asked of them: can it be reached without a session, and does the
 * thing it claims to do appear anywhere in it. The first is answered by the
 * handler checking the owner before it reads the body at all — which is
 * already asserted above — so what is checked here is the shape of what was
 * added.
 */

console.log("\napi/admin/data.mjs");

const data = read("api/admin/data.mjs");

check("the full export exists",
    /action === "export-all"/.test(data));

// Anchored to the export block, not to the file. The GET handler selects * and
// then nulls the token on the way out, which is safe and which a blanket regex
// would wrongly flag. What matters is that the download cannot contain a
// working key.
{
    const exportBlock = data.slice(
        data.indexOf('action === "export-all"'),
        data.indexOf('action === "reissue-dev"'),
    );
    // Only the dev_access call itself. A block-wide search also catches the
    // events query, which is allowed to select everything — a log entry has no
    // secret in it, and a table of grants does.
    const grantCall = /db\.select\("dev_access",\s*"([^"]*)"\)/.exec(exportBlock);
    check("the full export never queries every column of a grant",
        Boolean(grantCall) && !/select=\*/.test(grantCall[1]),
        grantCall ? grantCall[1].slice(0, 40) : "no dev_access query in the export");
    check("the full export names the grant columns it wants",
        /select=id,email,label,active,expires_at,last_used_at,use_count,created_at,revoked_at/.test(exportBlock));
}

check("the full export is recorded like every other action",
    /action: "export-all"/.test(data));

check("a grant can be re-issued without losing its history",
    /action === "reissue-dev"/.test(data));

check("re-issuing rotates the token rather than reading the old one",
    /devToken\(\)/.test(data) && /token,\s*\n\s*active: true/.test(data),
    "the stored token is unreachable by design; it has to be made again");

check("re-issuing clears a previous revocation",
    /revoked_at: null/.test(data),
    "otherwise the new link is dead on arrival");

check("the panel offers the link again on a live grant",
    /"Send link"/.test(panel) && /reissue-dev/.test(panel));

check("the panel can download a backup",
    /data-export-all/.test(read("admin/index.html")) && /export-all/.test(panel));

/* ---------------------------------------------------------------- *
 * The panel's own improvements, which are only worth having if they are
 * actually wired to something.
 * ---------------------------------------------------------------- */

console.log("\nadmin panel, the rest of it");

check("a grant that has expired is not called active",
    /function devState\(row\)/.test(panel) && /"expired"/.test(panel),
    "the clock takes access away without writing to the database");

check("live grants sort above dead ones",
    /rank\[devState\(a\)\] - rank\[devState\(b\)\]/.test(panel));

check("the activity log says what happened in words",
    /ACTION_WORDS/.test(panel) && /describeEvent/.test(panel),
    "the API's action names are not a sentence an owner reads");

check("deleting an address asks first",
    /function confirmDelete/.test(panel) && /confirmDelete\(tr/.test(panel),
    "it is the one action here that cannot be undone");

check("a destructive link is marked as one",
    /admin-link--danger/.test(panel) && /admin-link--danger/.test(read("assets/css/stilledev-admin.css")));

check("a failed refresh keeps the last data instead of erasing it",
    /Showing the last data/.test(panel));

check("the release countdown keeps ticking while the page is open",
    /function startTicker/.test(panel));

check("the menu lights up the section you are in",
    /data-spy/.test(read("admin/index.html")) &&
        /function installScrollspy/.test(panel) &&
        /IntersectionObserver/.test(panel),
    "five numbered anchors are a map only when one of them is lit");

check("the header counts the wait and can switch devmode",
    /data-head-count/.test(read("admin/index.html")) &&
        /els\.headCountValue/.test(panel) &&
        /data-devmode-quick/.test(read("admin/index.html")) &&
        /els\.devmodeQuick/.test(panel),
    "the two things the owner checks most, without scrolling to section 02");

check("the palette is reachable from the header",
    /data-palette-open/.test(read("admin/index.html")) &&
        /paletteOpen\.addEventListener\("click", openPalette\)/.test(panel));

check("there are keyboard shortcuts, and they stay out of the way of typing",
    /function shortcuts/.test(panel) && /typing/.test(panel),
    "/ inside a field has to type a slash");

check("the panel is printable",
    /@media print/.test(read("assets/css/stilledev-admin.css")),
    "a release list ends up on paper");

check("the tables pin their action column on a phone",
    /position: sticky/.test(read("assets/css/stilledev-admin.css")),
    "otherwise the buttons are off-screen and nothing says so");

/* ------------------------------------------------------------------ *
 * The build has to run somewhere that is not this machine
 * ------------------------------------------------------------------ *
 *
 * A deployment failed with module_not_found because a test imported its
 * sibling modules by absolute path — the path of the sandbox it was written
 * in. Everything passed here. Nothing passed in the builder, which has no
 * /home/user. The suite that proves the build is sound has to be sound in the
 * build, and it is the one place nobody looks for a hard-coded directory.
 */

{
    const scripts = readdirSync("scripts").filter((f) => f.endsWith(".mjs"));
    const absolute = [];
    for (const file of scripts) {
        const text = read(`scripts/${file}`);
        // import("..."), from "...", require("...") — any of them, absolute.
        const hits = text.match(/(?:from|import|require)\s*\(?\s*["'](\/(?:home|Users|root|tmp)\/[^"']*)["']/g);
        if (hits) absolute.push(`${file}: ${hits[0].slice(0, 60)}`);
    }
    check("no test imports from an absolute path",
        absolute.length === 0,
        absolute.join(" · ") || "the builder has no /home/user");
}

/* ------------------------------------------------------------------ *
 * The devmode switch, live: the handler itself, not its source
 * ------------------------------------------------------------------ *
 *
 * The panel sends { action: "devmode" } in the JSON body, and the
 * dispatcher can never see it — this path's URL says "session", and so
 * does any forwarded-path header. Every devmode POST therefore used to
 * answer 405 and the cookie that opens the site was never written: Enter
 * Devmode could not work. These calls are the whole fault, executed.
 */

console.log("\nthe devmode switch, end to end");

process.env.STILLEDEV_SESSION_SECRET = "test-secret-for-the-devmode-dispatch-0123456789";

const { default: sessionHandler } = await import("../api/auth/session.mjs");
const { createSession } = await import("../lib/session.mjs");

function postToSession(body, cookieHeader) {
    return sessionHandler({
        method: "POST",
        url: "/api/auth/session",
        headers: {
            get(name) {
                if (name === "cookie") return cookieHeader || "";
                if (name === "content-type") return "application/json";
                if (name === "host") return "stilledev.se";
                return null;
            },
        },
        json: async () => body,
    }, {});
}

{
    const answer = await postToSession({ action: "devmode", devmode: true }, "");
    check("Enter Devmode reaches its own branch instead of a 405",
        Boolean(answer) && answer.status === 403,
        answer ? `status ${answer.status} (owner_only means the branch ran)` : "no answer");
}

{
    const token = createSession(Date.now(), { subject: "owner", role: "owner" });
    const answer = await postToSession(
        { action: "devmode", devmode: true },
        `stilledev_dev=${encodeURIComponent(token)}`,
    );
    const lines = answer && typeof answer.headers.getSetCookie === "function"
        ? answer.headers.getSetCookie()
        : [];
    const raw = answer ? await answer.text() : "";
    check("the owner's devmode POST writes the cookie that opens the site",
        Boolean(answer) && answer.status === 200 &&
        lines.some((line) => line.indexOf("stilledev_devmode=1") === 0) &&
        raw.indexOf('"devmode":true') !== -1,
        `status ${answer && answer.status}, cookie: ${lines[0] || "ingen"}`);
    check("entering Devmode clears the legacy host-only preview cookie",
        lines.some(line => line.startsWith("stilledev_preview=; Max-Age=0") && !line.includes("Domain=")));
    check("entering Devmode clears the domain preview cookie too",
        lines.some(line => line.startsWith("stilledev_preview=; Max-Age=0") && line.includes("Domain=.stilledev.se")));
    check("the old host-only Devmode flag is replaced by the domain flag",
        lines.some(line => line.startsWith("stilledev_devmode=; Max-Age=0") && !line.includes("Domain=")) &&
        lines.some(line => line.startsWith("stilledev_devmode=1;") && line.includes("Domain=.stilledev.se")));
    const preview = await sessionHandler(new Request("https://www.stilledev.se/api/auth/session", {
        headers: { cookie: `stilledev_dev=${token}; stilledev_devmode=1; stilledev_preview=1` },
    }));
    const state = await preview.json();
    check("the session reports the effective mode rather than showing Devmode in preview",
        state.authenticated === true && state.preview === true && state.devmode === false);
}

{
    const answer = await postToSession({ preview: false }, "");
    check("a POST that names no action is still refused",
        Boolean(answer) && answer.status === 405,
        answer ? `status ${answer.status}` : "no answer");
}

{
    const answer = await sessionHandler({
        method: "GET",
        url: "/api/auth/session",
        headers: { get: () => null },
    }, {});
    const raw = answer ? await answer.text() : "";
    check("GET still answers who is looking",
        Boolean(answer) && answer.status === 200 && raw.indexOf('"authenticated":false') !== -1,
        `status ${answer && answer.status}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
