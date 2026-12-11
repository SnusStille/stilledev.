// © 2026 Stilledev. All rights reserved.
//
// Is production actually answering?
//
// A deploy can be READY and still be broken: routing that never reaches a
// function, a function that dies before it answers, a missing environment
// variable. From a browser all three are the same sentence, "could not reach
// the server". This asks the deployed site directly and fails loudly.
//
// Run: node scripts/smoke.mjs [origin]
// Default origin is https://www.stilledev.se

import { writeFileSync } from "node:fs";

const origin = (process.argv[2] || "https://www.stilledev.se").replace(/\/$/, "");

let failed = 0;
const report = [];

function line(ok, name, detail) {
    const text = `${ok ? "  ok  " : "  FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`;
    console.log(text);
    report.push(text);
    if (!ok) failed += 1;
}

/** Always leave a readable artefact, even if the run dies mid-way. */
function finish() {
    try {
        writeFileSync("smoke-report.txt", `${origin}\n\n${report.join("\n")}\n`);
    } catch (error) {
        console.log(`could not write the report: ${String(error.message).slice(0, 120)}`);
    }
}

process.on("exit", finish);
process.on("uncaughtException", error => {
    line(false, "the smoke run itself crashed", String(error && error.message).slice(0, 200));
    process.exit(1);
});
process.on("unhandledRejection", error => {
    line(false, "the smoke run itself rejected", String(error && error.message).slice(0, 200));
    process.exit(1);
});

/** A request that cannot outlive the run. A hanging endpoint must be a
 *  reported failure, not a job that has to be killed five minutes later. */
const TIMEOUT_MS = 15_000;

async function get(path) {
    const url = `${origin}${path}`;
    const started = Date.now();
    try {
        const response = await fetch(url, {
            headers: { Accept: "application/json" },
            redirect: "follow",
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const text = await response.text();
        return { url, status: response.status, text, ms: Date.now() - started, error: null };
    } catch (error) {
        return {
            url, status: 0, text: "", ms: Date.now() - started,
            error: `${String(error.name)}: ${String(error.message).slice(0, 100)}`,
        };
    }
}

function looksLikeHtml(text) {
    return /^\s*<(!doctype|html)/i.test(text);
}

console.log(`\nSmoke: ${origin}\n`);

/* The site itself. */
{
    const home = await get("/");
    line(home.status === 200, "the home page answers 200", `status ${home.status} in ${home.ms}ms`);
    line(!home.error, "the home page is reachable", home.error || "ok");
}

/* The function layer, on its own. This imports nothing and reads nothing, so
 *  if it does not answer, no handler would have answered either. */
{
    const ping = await get("/api/ping");
    line(ping.status === 200, "/api/ping answers 200", `status ${ping.status} in ${ping.ms}ms`);
    if (ping.status === 0) {
        line(false, "the function layer is reachable at all",
            `no answer in ${ping.ms}ms — the functions are not starting`);
    } else {
        try {
            const body = JSON.parse(ping.text);
            line(body.pong === true, "/api/ping answers the expected JSON");
        } catch (error) {
            line(false, "/api/ping answers parseable JSON", String(error.message).slice(0, 120));
        }
    }
}

/* A third function, older than the rest and importing almost nothing. Three
 *  answers — 404, a body, or a hang — distinguish routing from runtime. */
{
    const release = await get("/api/release");
    line(release.status === 200, "/api/release answers 200",
        `status ${release.status} in ${release.ms}ms`);
    if (release.status === 200) {
        line(/releaseAtMs/.test(release.text), "/api/release returns its body",
            release.text.slice(0, 100));
    }
}

/* The same answer, written the Node way. */
{
    const node = await get("/api/ping-node");
    line(node.status === 200, "/api/ping-node answers 200", `status ${node.status} in ${node.ms}ms`);
    if (node.status === 200) {
        line(/pong/.test(node.text), "/api/ping-node returns its body", node.text.slice(0, 120));
    }
}

/* A named declaration instead of an inline default export. */
{
    const named = await get("/api/ping3");
    line(named.status === 200, "/api/ping3 (named declaration) answers 200",
        `status ${named.status} in ${named.ms}ms`);
}

/* The identical file, under a name that has never been deployed. */
{
    const twin = await get("/api/ping2");
    line(twin.status === 200, "/api/ping2 (same code, new name) answers 200",
        `status ${twin.status} in ${twin.ms}ms`);
}

/* The same body at a directory route instead of a file route. */
{
    const dir = await get("/api/ping-node/");
    line(dir.status === 200, "/api/ping-node/ answers 200", `status ${dir.status} in ${dir.ms}ms`);
}

/* The API layer: a JSON answer, not a page and not a crash. */
{
    const health = await get("/api/health");
    line(health.status === 200, "/api/health answers 200", `status ${health.status} in ${health.ms}ms`);
    if (health.status === 0) {
        line(false, "/api/health answered at all", `no answer in ${health.ms}ms`);
    } else {
        line(!looksLikeHtml(health.text), "/api/health answers JSON, not the site",
            looksLikeHtml(health.text) ? "routing sent /api/ to index.html" : "ok");
    }
    if (health.status === 200) {
        try {
            const report = JSON.parse(health.text);
            const checks = report.checks || {};
            line(report.ok === true, "/api/health reports healthy",
                JSON.stringify(checks).slice(0, 200));
            line(checks.sessionVerifier === "ok", "the session verifier runs",
                String(checks.sessionVerifier));
            line(checks.cookieOptions === "ok", "the cookie options build",
                String(checks.cookieOptions));
            line(report.env && report.env.sessionSecret === true,
                "STILLEDEV_SESSION_SECRET is present", "sign-in cannot work without it");
            line(report.env && report.env.passwordHash === true,
                "STILLEDEV_DEV_PASSWORD_HASH is present", "sign-in cannot work without it");
            line(report.runtime && report.runtime.headersIsFetchHeaders !== undefined,
                "the runtime reports its request shape", JSON.stringify(report.runtime).slice(0, 160));
        } catch (error) {
            line(false, "/api/health answers parseable JSON", String(error.message).slice(0, 120));
        }
    }
}

/* The endpoint the panel calls on load. */
{
    const session = await get("/api/auth/session");
    line(session.status === 200, "/api/auth/session answers 200", `status ${session.status} in ${session.ms}ms`);
    if (session.status === 0) {
        line(false, "/api/auth/session answered at all", `no answer in ${session.ms}ms`);
    } else {
        line(!looksLikeHtml(session.text), "/api/auth/session answers JSON, not the site",
            looksLikeHtml(session.text) ? "routing sent /api/ to index.html" : "ok");
    }
    if (session.status === 200) {
        try {
            const body = JSON.parse(session.text);
            line(body.authenticated === false, "an anonymous visitor is not authenticated");
            line(typeof body.daysLeft === "number", "the session answer has the expected shape");
        } catch (error) {
            line(false, "/api/auth/session answers parseable JSON", String(error.message).slice(0, 120));
        }
    }
}

/* The admin page must be served, and must not need the API to render. */
{
    const admin = await get("/admin");
    line(admin.status === 200, "/admin answers 200", `status ${admin.status} in ${admin.ms}ms`);
    line(/sign in|access key/i.test(admin.text), "/admin serves the sign-in gate");
}

/* A wrong key is refused, and refused by the login endpoint — not the router. */
{
    const url = `${origin}/api/admin/login`;
    let result;
    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password: "definitely-not-the-key" }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const text = await response.text();
        result = { status: response.status, text };
    } catch (error) {
        result = { status: 0, text: String(error.message) };
    }
    line(result.status === 401 || result.status === 429,
        "a wrong key is refused with 401", `status ${result.status}`);
    if (result.status === 0) {
        line(false, "the login endpoint answered at all", "no answer within the ceiling");
    } else {
        line(!looksLikeHtml(result.text), "the login endpoint answers JSON, not the site");
    }
}

console.log(`\n${failed === 0 ? "All checks passed." : `${failed} check(s) failed.`}\n`);
process.exit(failed === 0 ? 0 : 1);
