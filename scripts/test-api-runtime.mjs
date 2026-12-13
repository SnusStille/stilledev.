// © 2026 Stilledev. All rights reserved.
//
// The API's runtime contract.
//
// Vercel has moved its Node functions onto the Web-standard Request. Two habits
// from the older Node-style request survive in this codebase and both broke
// sign-in in production:
//
//   request.headers.cookie          // undefined on a Headers instance
//   request.on("data", …)           // no such method on a Request
//
// Neither throws. The first makes a valid session cookie look absent, so the
// owner signs in successfully and every request afterwards says "unauthorized".
// The second 400s the request body, so a correct key looks wrong. Together they
// produced a panel that reported "Could not reach the server" and then, once
// that was fixed, "Wrong access key" — about a key that was correct.
//
// This file makes both shapes a build failure, and exercises the shims that
// replaced them against both request shapes.
//
// Run: node scripts/test-api-runtime.mjs

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { header, cookie, clientIp, origin, query } from "../lib/request.mjs";
import readJsonBody from "../lib/body.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

let passed = 0;
let failed = 0;

function check(name, condition, note) {
    if (condition) { passed += 1; console.log(`  ok    ${name}`); }
    else { failed += 1; console.log(`  FAIL  ${name}${note ? ` — ${note}` : ""}`); }
}

/* ------------------------------------------------------------------ *
 * No handler may assume the Node request shape
 * ------------------------------------------------------------------ */

function walk(dir) {
    const out = [];
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) out.push(...walk(full));
        else if (name.endsWith(".mjs")) out.push(full);
    }
    return out;
}

{
    // lib/body.mjs and lib/request.mjs are the shims. Reading both shapes is
    // the entire reason they exist, so they are the two files allowed to.
    const shims = ["lib/body.mjs", "lib/request.mjs"];
    const files = [...walk("api"), ...walk("lib")].filter(f => !shims.includes(f.replace(/\\/g, "/")));
    const offenders = [];
    for (const file of files) {
        const body = readFileSync(file, "utf8");
        // Property access on headers, which only Works on a plain object.
        const propertyReads = body.match(/request\.headers\[[^\]]+\]/g) || [];
        const dotReads = body.match(/request\.headers\.(?!get\b)[a-z-]+/gi) || [];
        // Node stream reads on the request.
        const streamReads = body.match(/request\.on\(\s*["'](data|end|error)["']/g) || [];
        for (const hit of [...propertyReads, ...dotReads, ...streamReads]) {
            offenders.push(`${file}: ${hit.trim()}`);
        }
    }
    check("no handler reads the request as a Node object",
        offenders.length === 0,
        offenders.join("; "));
}

/* ------------------------------------------------------------------ *
 * The shims, both ways round
 * ------------------------------------------------------------------ */

{
    const web = new Request("https://stilledev.se/api/x", {
        headers: { cookie: "stilledev_dev=abc.def.ghi", "x-forwarded-for": "1.2.3.4" },
    });
    const node = {
        headers: { cookie: "stilledev_dev=abc.def.ghi", "x-forwarded-for": "1.2.3.4" },
    };

    check("header() reads a Web Request", header(web, "cookie") === "stilledev_dev=abc.def.ghi");
    check("header() reads a Node request", header(node, "cookie") === "stilledev_dev=abc.def.ghi");
    check("cookie() reads a Web Request", cookie(web, "stilledev_dev") === "abc.def.ghi");
    check("cookie() reads a Node request", cookie(node, "stilledev_dev") === "abc.def.ghi");
    check("a missing cookie is null, not the string 'undefined'",
        cookie(web, "nope") === null && cookie(node, "nope") === null);
    check("clientIp() reads both", clientIp(web) === "1.2.3.4" && clientIp(node) === "1.2.3.4");

    const empty = new Request("https://stilledev.se/x");
    check("an absent header is null", header(empty, "cookie") === null);
    check("clientIp() falls back rather than returning null", clientIp(empty) === "unknown");
}

/* ------------------------------------------------------------------ *
 * The body reader
 * ------------------------------------------------------------------ */

{
    const web = new Request("https://stilledev.se/api/x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "test-key" }),
    });
    const body = await readJsonBody(web);
    check("readJsonBody() reads a Web Request body", body && body.password === "test-key");

    // The Node stream shape, built by hand.
    const listeners = {};
    const nodeRequest = {
        on(event, fn) { (listeners[event] = listeners[event] || []).push(fn); return nodeRequest; },
        destroy() {},
    };
    const read = readJsonBody(nodeRequest);
    (listeners.data || []).forEach(fn => fn(Buffer.from('{"password":"test-key"}')));
    (listeners.end || []).forEach(fn => fn());
    const nodeBody = await read;
    check("readJsonBody() reads a Node stream body", nodeBody && nodeBody.password === "test-key");

    let threw = false;
    try {
        await readJsonBody(new Request("https://stilledev.se/x", { method: "POST", body: "not json" }));
    } catch (error) { threw = true; }
    check("a malformed body rejects rather than passing an empty object", threw);
}

/* ------------------------------------------------------------------ *
 * `request.url` is a path on the Node runtime, not a URL
 * ------------------------------------------------------------------ */

{
    // Vercel's Node function receives { url: "/api/auth/session" }. Handing
    // that to `new URL()` throws "Invalid URL" and the function dies with a
    // 500 before it can answer — which is exactly what took the panel down in
    // production while every local test, using a Web Request, passed.
    const nodeish = {
        url: "/api/admin/grant-dev?t=abc123",
        method: "GET",
        headers: { host: "www.stilledev.se", "x-forwarded-proto": "https" },
    };

    check("origin() survives a path-only request.url",
        origin(nodeish) === "https://www.stilledev.se", origin(nodeish));

    check("query() reads the query string from a path-only request.url",
        query(nodeish, "t") === "abc123", String(query(nodeish, "t")));

    const web = new Request("https://stilledev.se/api/admin/grant-dev?t=abc123");
    check("origin() reads a Web Request", origin(web) === "https://stilledev.se", origin(web));
    check("query() reads a Web Request", query(web, "t") === "abc123");

    // Every exported handler, called with the Node shape. None may throw.
    process.env.STILLEDEV_SESSION_SECRET = "test-secret-that-is-at-least-32-chars-long";
    const files = [
        "../api/auth/session.mjs",
        "../api/admin/data.mjs",
        "../api/admin/grant-dev.mjs",
        "../api/release.mjs",
        "../api/signup.mjs",
        "../api/admin/login.mjs",
        "../api/auth/login.mjs",
    ];

    for (const file of files) {
        const module = await import(file);
        const handler = module.default;
        if (typeof handler !== "function") {
            check(`${file} exports a handler`, false);
            continue;
        }
        const name = file.replace("../api/", "").replace(".mjs", "");
        let thrown = null;
        try {
            await handler({
                url: `/api/${name}`,
                method: "GET",
                headers: {},
            });
        } catch (error) {
            thrown = error;
        }
        check(`${name} answers a path-only request instead of throwing`,
            thrown === null, thrown && String(thrown.message).slice(0, 80));
    }
}

/* ------------------------------------------------------------------ *
 * A returned Response is written to a Node response, not dropped
 * ------------------------------------------------------------------ */

{
    // Vercel's Node runtime gives a handler (request, response) and waits for
    // the handler to write. A handler that returns a Response and writes
    // nothing hangs the request with no error anywhere — which is what took
    // the admin panel down in production while every test here passed.
    function fakeResponse() {
        const written = { headers: {}, body: null, ended: false };
        return {
            statusCode: 0,
            headersSent: false,
            writableEnded: false,
            setHeader(k, v) { written.headers[k.toLowerCase()] = v; },
            end(chunk) {
                if (chunk !== undefined) written.body = String(chunk);
                this.writableEnded = true;
                written.ended = true;
            },
            written,
        };
    }

    const handler = async () => new Response(JSON.stringify({ ok: true }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
    });

    const res = fakeResponse();
    writeTo(res, await handler({ url: "/api/x", method: "GET", headers: {} }));
    await new Promise(r => setTimeout(r, 10));

    check("a returned Response is written to the Node response",
        res.written.ended === true, "the handler returned and nothing was written");
    check("the status is carried across", res.statusCode === 201, String(res.statusCode));
    check("the body is carried across", res.written.body === '{"ok":true}', String(res.written.body));
    check("the content type is carried across",
        res.written.headers["content-type"] === "application/json",
        String(res.written.headers["content-type"]));

    // Every cookie must survive. A Headers object collapses them unless asked.
    const withCookies = async () => {
        const headers = new Headers({ "Content-Type": "application/json" });
        headers.append("Set-Cookie", "a=1; Path=/");
        headers.append("Set-Cookie", "b=2; Path=/");
        return new Response("{}", { status: 200, headers });
    };
    const cookieRes = fakeResponse();
    writeTo(cookieRes, await withCookies({ url: "/api/x", method: "GET", headers: {} }));
    await new Promise(r => setTimeout(r, 10));
    const setCookie = cookieRes.written.headers["set-cookie"];
    check("both cookies reach the Node response",
        Array.isArray(setCookie) && setCookie.length === 2,
        JSON.stringify(setCookie));

    // The Web runtime must still receive the Response untouched.
    const web = await handler({ url: "/api/x", method: "GET", headers: {} });
    check("without a Node response the Response is returned", web instanceof Response);
    check("the Web path keeps its status", web.status === 201);

    // A 204 must not become the body "null".
    const noContent = async () => new Response(null, { status: 204 });
    const emptyRes = fakeResponse();
    writeTo(emptyRes, await noContent({ url: "/api/x", method: "DELETE", headers: {} }));
    await new Promise(r => setTimeout(r, 10));
    check("a 204 writes no body", emptyRes.written.body === null, String(emptyRes.written.body));
}

/* ------------------------------------------------------------------ *
 * A sign-in actually authenticates, end to end
 * ------------------------------------------------------------------ */

{
    // The real thing, not a mock: hash a password, post it through the real
    // handler, and then use the cookie it sets on the real data handler's
    // owner check. This is the path the owner walks.
    process.env.STILLEDEV_SESSION_SECRET = "test-secret-that-is-at-least-32-chars-long";
    const session = await import("../lib/session.mjs");
    process.env.STILLEDEV_DEV_PASSWORD_HASH = await session.hashPassword("correct-horse");

    const { default: login } = await import("../api/admin/login.mjs");
    const res = await login(new Request("https://stilledev.se/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "correct-horse" }),
    }));

    check("the real login handler accepts the right key",
        res.status === 200, `status ${res.status}`);

    const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const issued = cookies.find(c => /^stilledev_dev=[^;]+;/.test(c));
    check("it sets the session cookie", Boolean(issued),
        "a 200 without a cookie is a sign-in that forgets you");
    check("login expires any host-only session before setting the shared session",
        cookies.some(c => c.startsWith("stilledev_dev=; Max-Age=0") && !c.includes("Domain=")) &&
        issued?.includes("Domain=.stilledev.se"));

    if (issued) {
        const token = decodeURIComponent(issued.split(";")[0].slice("stilledev_dev=".length));
        const verified = session.verifySession(token);
        check("the cookie it set verifies as an owner", verified && verified.role === "owner");

        // And the token is readable the way every handler now reads it.
        const request = new Request("https://stilledev.se/api/admin/data", {
            headers: { cookie: `stilledev_dev=${encodeURIComponent(token)}` },
        });
        check("the cookie reads back through the shared reader",
            cookie(request, "stilledev_dev") === token);
    }

    const wrong = await login(new Request("https://stilledev.se/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "wrong" }),
    }));
    check("the wrong key is refused", wrong.status === 401);
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
