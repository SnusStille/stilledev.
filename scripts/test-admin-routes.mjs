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

import { readFileSync } from "node:fs";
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
check("devmode states its action", /withAction\("preview"/.test(panel));
check("the marker is cleared on the way out, success or failure",
    /function \(error\) \{ clear\(\); throw error; \}/.test(panel));
check("a failed sign-out does not claim it worked",
    !/catch\(function \(\) \{[^}]*showGate\("Signed out/.test(panel));

console.log("\napi/auth/session.mjs");

const session = read("api/auth/session.mjs");
check("sign out clears the session cookie", /COOKIE\.session, "", \{ \.\.\.options, maxAge: 0 \}/.test(session));
check("sign out clears the preview cookie too", /COOKIE\.preview, "", \{ \.\.\.options, maxAge: 0 \}/.test(session));
check("preview refuses an anonymous caller", /action === "preview"[\s\S]{0,120}!authenticated/.test(session));
check("every POST that is not one of the three is a 404", /return json\(404, \{ error: "not_found" \}\)/.test(session));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
