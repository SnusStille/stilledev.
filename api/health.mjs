// © 2026 Stilledev. All rights reserved.
//
// GET /api/health — is the API layer alive, and on which request shape?
//
// This exists because the panel's failures were invisible from outside: a
// function that dies before it can answer and a route that was never reached
// both look like "could not reach the server" in a browser. A surface that
// answers the question directly is worth more than any amount of guessing.
//
// It reports only facts about the runtime, never a secret: no environment
// value is echoed, only whether one is present.

import { verifySession, cookieOptions } from "../lib/session.mjs";
import { cookie as readCookie } from "../lib/request.mjs";
import { COOKIE } from "../lib/release.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

/**
 * Which handler API is this process running on? Vercel's Node runtime hands
 * over a Node-shaped object ({ url: "/path", headers: {} }); the Web runtime
 * hands over a Request with an absolute url and a Headers instance.
 */
function runtimeShape(request) {
    const url = String((request && request.url) || "");
    const headers = request && request.headers;
    return {
        urlIsAbsolute: /^https?:\/\//i.test(url),
        url: url.slice(0, 120),
        headersIsFetchHeaders:
            Boolean(headers) && typeof headers.get === "function",
        hasJson: typeof (request && request.json) === "function",
    };
}

function json(status, body) {
    return new Response(JSON.stringify(body, null, 2), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store, private",
        },
    });
}

async function handler(request) {
    const started = Date.now();
    const report = {
        ok: true,
        runtime: runtimeShape(request),
        env: {
            sessionSecret: Boolean(process.env.STILLEDEV_SESSION_SECRET),
            passwordHash: Boolean(process.env.STILLEDEV_DEV_PASSWORD_HASH),
            supabase: Boolean(process.env.SUPABASE_URL),
            prelaunchMode: process.env.STILLEDEV_PRELAUNCH_MODE || "(unset)",
        },
        checks: {},
    };

    // Every call the panel makes, exercised in place. If a page can read this
    // report, the function started — which is half of what used to fail.
    try {
        const token = readCookie(request, COOKIE.session);
        verifySession(token);
        report.checks.sessionVerifier = "ok";
    } catch (error) {
        report.ok = false;
        report.checks.sessionVerifier = String(error.message).slice(0, 120);
    }

    try {
        cookieOptions();
        report.checks.cookieOptions = "ok";
    } catch (error) {
        report.ok = false;
        report.checks.cookieOptions = String(error.message).slice(0, 120);
    }

    try {
        // The session endpoint's own URL handling, which used to throw
        // "Invalid URL" and take the whole function down.
        const raw = String((request && request.url) || "");
        const action = raw.split("?")[0].split("/").filter(Boolean).pop() || "";
        report.checks.sessionRoute = action === "health" ? "reachable" : `unexpected:${action}`;
    } catch (error) {
        report.ok = false;
        report.checks.sessionRoute = String(error.message).slice(0, 120);
    }

    report.elapsedMs = Date.now() - started;
    return json(report.ok ? 200 : 503, report);
}

// The shape Vercel's Node runtime accepts: a plain function taking
// (request, response) that writes for itself. A Response is still returned
// untouched on a Web runtime, where there is no response to write to.
// See lib/respond.mjs for why this is not optional on this project.
export default function exported(request, response) {
    const result = handler(request, response);
    if (!isNodeResponse(response)) return result;
    Promise.resolve(result).then(function (answer) {
        if (answer instanceof Response) writeTo(response, answer);
    }).catch(function (error) {
        if (response.writableEnded || response.headersSent) return;
        response.statusCode = 500;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(JSON.stringify({ error: "handler_failed", detail: String(error && error.message).slice(0, 160) }));
    });
}
