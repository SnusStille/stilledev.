// © 2026 Stilledev. All rights reserved.
//
// POST /api/signup   { email, source? }
//
// Adds an address to the release list. Public: anybody may call this.
//
// The request goes through this endpoint rather than straight to Supabase for
// three reasons: the email can be validated and normalised in one place, the
// same address twice gets an honest answer instead of a database error, and a
// per-client rate limit sits in front of the table so the public anon key
// cannot be used by a script to fill it with junk.

import { db, isConfigured } from "../lib/supabase.mjs";
import readJsonBody from "../lib/body.mjs";
import { clientIp } from "../lib/request.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

const attempts = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

// Deliberately permissive. The only address this must reject is one that is
// not an address at all; deciding which real addresses are valid is the job of
// the mail that eventually gets sent, not of a regex here.
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function json(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}

function clientKey(request) {
    // Vercel sets the first hop. A spoofed header only misattributes the limit,
    // it does not bypass the table's own constraints.
    return String(
        clientIp(request) ||
        "unknown",
    ).split(",")[0].trim();
}

function withinLimit(key) {
    const now = Date.now();
    const record = attempts.get(key);
    if (!record || record.until < now) {
        attempts.set(key, { count: 1, until: now + WINDOW_MS });
        return true;
    }
    if (record.count >= MAX_ATTEMPTS) return false;
    record.count += 1;
    if (attempts.size > 4096) {
        for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
    }
    return true;
}

const readBody = readJsonBody;

async function handler(request) {
    if (request.method !== "POST") {
        return json(405, { error: "method_not_allowed" });
    }

    if (!withinLimit(clientKey(request))) {
        return json(429, { error: "too_many_requests" });
    }

    let body;
    try {
        body = await readBody(request);
    } catch {
        return json(400, { error: "bad_request" });
    }

    // A field nobody sees must not accept data. If it is filled, a bot did it.
    if (body && typeof body.company === "string" && body.company.trim() !== "") {
        return json(200, { ok: true });
    }

    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (email.length < 5 || email.length > 254 || !EMAIL.test(email)) {
        return json(400, { error: "invalid_email" });
    }

    if (!isConfigured()) {
        console.error("[signup] Supabase is not configured");
        return json(503, { error: "unavailable" });
    }

    try {
        await db.insert("release_signups", {
            email,
            locale: typeof body.locale === "string" ? body.locale.slice(0, 12) : null,
            referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 300) : null,
            source: typeof body.source === "string" ? body.source.slice(0, 40) : "release-notice",
        });
        return json(200, { ok: true, already: false });
    } catch (error) {
        // 23505 is Postgres's unique violation: this address is already on the
        // list. That is a success from the visitor's point of view, and saying
        // so plainly is what stops them trying again.
        if (error.status === 409 || /duplicate key|23505/i.test(error.message || "")) {
            return json(200, { ok: true, already: true });
        }
        // Never log the address itself.
        console.error("[signup] insert failed:", String(error.message || "").slice(0, 120));
        return json(500, { error: "failed" });
    }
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
