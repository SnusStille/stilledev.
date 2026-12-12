// © 2026 Stilledev. All rights reserved.
//
// POST /api/auth/login   { password }
//
// Verifies the owner's password, and on success sets a signed, HttpOnly session
// cookie for 30 days. On failure it says nothing useful and counts the attempt.
//
// Rate limiting is per client key in module memory. Vercel keeps a function
// instance warm between requests, so this catches the realistic case — someone
// hammering the endpoint in one sitting. It is not a distributed limiter; see
// the report for that limitation. The salt-in-the-response-time design is
// deliberately avoided: a wrong password and a right one take the same path
// through scrypt, so the response time does not leak whether the password was
// close.

import { createHash } from "node:crypto";
import { verifyPassword, createSession, cookieOptions } from "../../lib/session.mjs";
import { COOKIE } from "../../lib/release.mjs";
import readJsonBody from "../../lib/body.mjs";
import { clientIp } from "../../lib/request.mjs";
import { writeTo, isNodeResponse } from "../../lib/respond.mjs";

const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 6;

function clientKey(request) {
    const ip = clientIp(request);
    return createHash("sha256").update(String(ip)).digest("hex");
}

function throttle(key) {
    const now = Date.now();
    const record = attempts.get(key);
    if (!record || record.until < now) {
        attempts.set(key, { count: 1, until: now + WINDOW_MS });
        return true;
    }
    if (record.count >= MAX_ATTEMPTS) return false;
    record.count++;
    // Keep the map from growing without bound on a long-lived instance.
    if (attempts.size > 2048) {
        for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
    }
    return true;
}

const readBody = readJsonBody;

function json(status, body, extraHeaders = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            ...extraHeaders,
        },
    });
}

async function handler(request) {
    if (request.method !== "POST") {
        return json(405, { error: "method_not_allowed" }, { Allow: "POST" });
    }

    const key = clientKey(request);
    if (!throttle(key)) {
        return json(429, { error: "too_many_attempts" }, { "Retry-After": "900" });
    }

    let body;
    try {
        body = await readBody(request);
    } catch {
        return json(400, { error: "bad_request" });
    }

    const password = typeof body.password === "string" ? body.password : "";
    if (!password || password.length > 256) {
        return json(401, { error: "invalid" });
    }

    let ok = false;
    try {
        ok = await verifyPassword(password);
    } catch (error) {
        // Misconfiguration fails closed and is logged without any secret.
        console.error("[auth] verification unavailable:", error.message);
        return json(500, { error: "unavailable" });
    }

    if (!ok) return json(401, { error: "invalid" });

    let token;
    try {
        token = createSession();
    } catch (error) {
        console.error("[auth] cannot create session:", error.message);
        return json(500, { error: "unavailable" });
    }

    // A successful login also clears any public-preview flag, so the owner
    // gets the full site back without a second step.
    const options = cookieOptions();
    const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    headers.append("Set-Cookie", serialize(COOKIE.session, token, options));
    headers.append("Set-Cookie", serialize(COOKIE.preview, "", { ...options, maxAge: 0 }));

    // The attempt counter is reset on success so a legitimate owner who
    // fat-fingers the password six times is not locked out afterwards.
    attempts.delete(key);

    return new Response(JSON.stringify({ ok: true, days: 30 }), { status: 200, headers });
}

function serialize(name, value, options) {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
    parts.push(`Path=${options.path || "/"}`);
    if (options.httpOnly) parts.push("HttpOnly");
    if (options.secure) parts.push("Secure");
    if (options.sameSite) parts.push(`SameSite=${options.sameSite === "lax" ? "Lax" : options.sameSite}`);
    return parts.join("; ");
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
