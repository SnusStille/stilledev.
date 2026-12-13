// © 2026 Stilledev. All rights reserved.
//
// The deploy's routing contract.
//
// This exists because of a real failure: vercel.json used the legacy `routes`
// array, whose final entry was a catch-all to /index.html. `routes` accepts a
// `handle: "filesystem"` step, but that step does not resolve serverless
// functions when `outputDirectory` is set — so every request to /api/* was
// answered with the landing page. The admin panel loaded, asked
// /api/auth/session where it stood, received HTML, and reported "Could not
// reach the server". Nobody could log in, and nothing in the build could see it.
//
// The rule this file enforces: no rewrite may ever match an /api/ path.
//
// Run: node scripts/test-routing.mjs

import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
let failed = 0;

function check(name, condition, note) {
    if (condition) {
        passed += 1;
        console.log(`  ok    ${name}`);
    } else {
        failed += 1;
        console.log(`  FAIL  ${name}${note ? ` — ${note}` : ""}`);
    }
}

const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

/* ------------------------------------------------------------------ *
 * The rewrite table
 * ------------------------------------------------------------------ */

{
    // `routes` cannot express this correctly next to an outputDirectory. Its
    // replacement is rewrites, which run after functions have been resolved.
    check("vercel.json does not use the legacy routes array",
        config.routes === undefined,
        "routes cannot resolve functions alongside outputDirectory");
    check("rewrites are used instead",
        Array.isArray(config.rewrites) && config.rewrites.length > 0);

    /* An API path may be rewritten — but only onto another API path.
     *
     * The rule this check exists for is the one that cost a day: a legacy
     * `routes` entry sent /api/* to index.html, so every endpoint answered with
     * the site and the panel reported "could not reach the server" while the
     * functions were fine. What must never happen is an /api/ path landing on
     * the site.
     *
     * What must be allowed is one function answering several names, which is
     * how Sign out and Devmode exist at all without a ninth serverless function
     * — the Hobby plan's ceiling is twelve and this project keeps a margin
     * under it. /api/auth/logout -> /api/auth/session is a reverse proxy to a
     * function, not a swallow. */
    let swallowsApi = null;
    let proxiesApi = [];
    for (const rule of config.rewrites || []) {
        let re;
        try {
            re = new RegExp(`^${rule.source}$`);
        } catch (error) {
            check(`rewrite source compiles: ${rule.source}`, false, error.message);
            continue;
        }
        // Every API path the site actually calls, plus a few shapes it might.
        for (const path of [
            "/api/release",
            "/api/auth/session",
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/preview",
            "/api/admin/login",
            "/api/admin/data",
            "/api/admin/grant-dev",
            "/api/signup",
            "/api/conversation",
        ]) {
            if (!re.test(path)) continue;
            if (String(rule.destination).startsWith("/api/")) {
                proxiesApi.push(`${rule.source} -> ${rule.destination}`);
            } else {
                swallowsApi = `${rule.source} -> ${rule.destination} matches ${path}`;
            }
        }
    }
    check("no rewrite sends an API path to the site",
        swallowsApi === null,
        swallowsApi || "");
    check("an API path may only be proxied to another API path",
        proxiesApi.every((line) => line.includes("-> /api/")),
        proxiesApi.join(", ") || "inga");
    check("the proxy targets a file that exists",
        proxiesApi.every((line) => {
            const destination = line.split("-> ")[1];
            return existsSync(join(root, `${destination}.mjs`));
        }),
        proxiesApi.join(", ") || "inga");

    // The catch-all still has to catch: a deep link must reach the scene, which
    // is a single-page application behind /index.html.
    // The catch-all is the rule that lands on /index.html, not merely the first
    // rule containing a wildcard — /assets/(.*) is also one, and picking it
    // first made this check pass on the wrong rule.
    const catchAll = (config.rewrites || []).find(r =>
        r.destination === "/index.html" && /\.\*|\(.*\)/.test(r.source));
    check("a catch-all rewrite still exists for deep links", Boolean(catchAll));
    check("rewrite sources avoid regex groups Vercel rejects",
        (config.rewrites || []).every(r =>
            !/\?\)|\|/.test(r.source) && !/\?\//.test(r.source)),
        "trailing-slash '?' and alternation are route-regex, not path-to-regexp");
    if (catchAll) {
        const re = new RegExp(`^${catchAll.source}$`);
        check("the catch-all catches a deep link", re.test("/work/stilledev"));
        check("the catch-all does not catch the API", !re.test("/api/admin/data"));
    }
}

/* ------------------------------------------------------------------ *
 * Redirects
 * ------------------------------------------------------------------ */

{
    const redirects = config.redirects || [];
    // `redirects` uses path-to-regexp sources — literal paths, :params and
    // :splat — not raw regex. The old `routes` entries were regex and Vercel
    // rejected them outright when the redirects were first written.
    check("the legal redirects survived the move off routes",
        redirects.some(r => r.source === "/privacy" && r.destination === "/legal/privacy"),
        "these were tested before; the shape changed, the behaviour must not");
    check("a redirect source is a literal path, not a regex group",
        redirects.every(r => !/\(\?:|\(\?=|\(\?!|\\\./.test(r.source)),
        "Vercel rejects regex in redirect sources with a 400");
    check("redirects are permanent where they were permanent",
        redirects.every(r => r.permanent === true));
    check("Labs aliases reach the cookie-aware middleware before any redirect",
        !redirects.some(r => r.source === "/labs" || r.source === "/labs.html"));

    check("no redirect captures the API",
        !redirects.some(r => {
            try { return new RegExp(`^${r.source}$`).test("/api/release"); }
            catch (error) { return false; }
        }));
}

/* ------------------------------------------------------------------ *
 * Headers
 * ------------------------------------------------------------------ */

{
    const headers = config.headers || [];
    const flat = headers.flatMap(h => (h.headers || []).map(x => `${x.key}=${x.value}`));
    check("the cross-origin isolation headers survived",
        flat.some(h => h.startsWith("Cross-Origin-Embedder-Policy=")),
        "the scene needs them to run its workers");
    check("CORS survives",
        flat.some(h => h.startsWith("Access-Control-Allow-Origin=")));
    check("the wasm type survives",
        flat.some(h => h.includes("application/wasm")),
        "a mis-typed wasm module fails to instantiate");
}

/* ------------------------------------------------------------------ *
 * The functions the routes were hiding
 * ------------------------------------------------------------------ */

{
    const files = [
        "api/admin/login.mjs",
        "api/admin/data.mjs",
        "api/admin/grant-dev.mjs",
        "api/auth/session.mjs",
        "api/auth/login.mjs",
        "api/release.mjs",
    ];
    for (const file of files) {
        let ok = true;
        try {
            const body = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
            ok = /export\s+default/.test(body);
        } catch (error) {
            ok = false;
        }
        check(`${file} exists and exports a handler`, ok);
    }
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
