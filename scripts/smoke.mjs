// © 2026 Stilledev. All rights reserved.
//
// Is production answering?
//
// A deploy can be READY and still be broken: routing that never reaches a
// function, a function that dies before it answers, a missing environment
// variable. From a browser all three are the same sentence, "could not reach
// the server". This asks the deployed site directly and fails loudly.
//
// It asks only about the endpoints the panel actually uses. The Hobby plan
// allows twelve serverless functions per deployment and the project needs
// eight; adding probe endpoints to test the API is what broke the build once,
// so the test uses the real routes and nothing else.
//
// Run: node scripts/smoke.mjs [origin]
// Default origin is https://www.stilledev.se

import { writeFileSync } from "node:fs";

const origin = (process.argv[2] || "https://www.stilledev.se").replace(/\/$/, "");
const TIMEOUT_MS = 15_000;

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

async function request(path, init) {
    const url = `${origin}${path}`;
    const started = Date.now();
    try {
        const response = await fetch(url, Object.assign({
            redirect: "follow",
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }, init || {}));
        const text = await response.text();
        return { status: response.status, text, ms: Date.now() - started, error: null };
    } catch (error) {
        return {
            status: 0,
            text: "",
            ms: Date.now() - started,
            error: `${String(error.name)}: ${String(error.message).slice(0, 100)}`,
        };
    }
}

const looksLikeHtml = text => /^\s*<(!doctype|html)/i.test(text);

/** A route that never answered is a failure in its own right. */
function answered(result, path) {
    if (result.status === 0) {
        line(false, `${path} answered at all`, `no answer in ${result.ms}ms`);
        return false;
    }
    line(!looksLikeHtml(result.text), `${path} answers JSON, not the site`,
        looksLikeHtml(result.text) ? "routing sent /api/ to index.html" : "ok");
    return true;
}

console.log(`\nSmoke: ${origin}\n`);

/* The site itself. */
{
    const home = await request("/");
    line(home.status === 200, "the home page answers 200", `status ${home.status} in ${home.ms}ms`);
}

/* The admin shell must be served, and must not need the API to render. */
{
    const admin = await request("/admin");
    line(admin.status === 200, "/admin answers 200", `status ${admin.status} in ${admin.ms}ms`);
    line(/sign in|access key/i.test(admin.text), "/admin serves the sign-in gate");
}

/* The endpoint the panel calls on load. This is the one that decides whether
 *  the owner sees a sign-in form or "could not reach the server". */
{
    const session = await request("/api/auth/session");
    line(session.status === 200, "/api/auth/session answers 200",
        `status ${session.status} in ${session.ms}ms`);
    if (answered(session, "/api/auth/session") && session.status === 200) {
        try {
            const body = JSON.parse(session.text);
            line(body.authenticated === false, "an anonymous visitor is not authenticated");
            line(typeof body.daysLeft === "number", "the session answer has the expected shape");
        } catch (error) {
            line(false, "/api/auth/session answers parseable JSON", String(error.message).slice(0, 120));
        }
    }
}

/* The release clock is public and imports almost nothing: if this hangs too,
 *  the fault is the function layer, not the session code. */
{
    const release = await request("/api/release");
    line(release.status === 200, "/api/release answers 200",
        `status ${release.status} in ${release.ms}ms`);
}

/* A wrong key must be refused by the login endpoint, not by the router. */
{
    const result = await request("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "definitely-not-the-key" }),
    });
    line(result.status === 401 || result.status === 429,
        "a wrong key is refused with 401", `status ${result.status}`);
    if (result.status !== 0) {
        line(!looksLikeHtml(result.text), "the login endpoint answers JSON, not the site");
    }
}

console.log(`\n${failed === 0 ? "All checks passed." : `${failed} check(s) failed.`}\n`);
process.exit(failed === 0 ? 0 : 1);
