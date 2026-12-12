// © 2026 Stilledev. All rights reserved.
//
// POST /api/admin/login   { password }
//
// The owner's way in. On success it sets a signed, HttpOnly session cookie with
// the owner role, which is the only token that may open the admin panel and the
// only token that may grant Devmode to somebody else.
//
// This replaces the old Cmd/Ctrl+Shift+L panel. There is now one door.

import { createHash } from "node:crypto";
import { verifyPassword, createSession, cookieOptionsFor, serializeCookie, ROLE } from "../../lib/session.mjs";
import { db, isConfigured } from "../../lib/supabase.mjs";
import { COOKIE } from "../../lib/release.mjs";
import readJsonBody from "../../lib/body.mjs";
import { clientIp } from "../../lib/request.mjs";
import { writeTo, isNodeResponse } from "../../lib/respond.mjs";

const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 6;

function clientKey(request) {
    return createHash("sha256").update(String(clientIp(request))).digest("hex");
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
    if (attempts.size > 2048) {
        for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
    }
    return true;
}

/**
 * The request body, from either kind of request.
 *
 * Vercel has moved its Node functions onto the Web-standard Request, which has
 * a json() method and no events. The old Node-style stream has events and no
 * json(). This handler reads whichever it is given, because a panel that works
 * on one runtime and 400s on the other is a panel that is broken and looks
 * configured.
 */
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
    if (!password || password.length > 256) return json(401, { error: "invalid" });

    let ok = false;
    try {
        ok = await verifyPassword(password);
    } catch (error) {
        console.error("[admin] password verification unavailable:", error.message);
        return json(500, { error: "unavailable" });
    }

    if (!ok) return json(401, { error: "invalid" });

    let token;
    try {
        token = createSession(Date.now(), { subject: "owner", role: ROLE.owner });
    } catch (error) {
        console.error("[admin] cannot create session:", error.message);
        return json(500, { error: "unavailable" });
    }

    const options = cookieOptionsFor(request);
    const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
    });
    // The same cookie name as before, so an existing session keeps working —
    // but the token now carries the owner role.
    headers.append("Set-Cookie", serializeCookie(COOKIE.session, token, options));
    // A login of any kind clears public-preview mode.
    headers.append("Set-Cookie", serializeCookie(COOKIE.preview, "", { ...options, maxAge: 0 }));

    attempts.delete(key);

    if (isConfigured()) {
        db.insert("admin_events", { action: "login", detail: { at: new Date().toISOString() } })
            .catch(() => { /* an audit line is not worth failing a login over */ });
    }

    return new Response(JSON.stringify({ ok: true, role: "owner", days: 30 }), { status: 200, headers });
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
