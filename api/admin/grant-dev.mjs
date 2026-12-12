// © 2026 Stilledev. All rights reserved.
//
// POST /api/admin/grant-dev   { email, label?, days? }
//
// Owner only. Grants one person the full site until revoked.
//
// Two things are returned: the signed token, which the panel shows once so it
// can be copied, and a URL that sets the cookie when opened. The URL is the
// practical way to hand access to somebody who is not a developer: they click
// it once and their browser holds the session for thirty days.
//
// The token is stored in dev_access so middleware can re-check it on every
// document request. Revoking the row ends the access immediately.

import { createSession, verifySession, devToken, ROLE, cookieOptionsFor, serializeCookie } from "../../lib/session.mjs";
import { db, isConfigured } from "../../lib/supabase.mjs";
import { COOKIE } from "../../lib/release.mjs";
import readJsonBody from "../../lib/body.mjs";
import { cookie as readCookie, origin, query } from "../../lib/request.mjs";
import { writeTo, isNodeResponse } from "../../lib/respond.mjs";

function json(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store, private",
            Vary: "Cookie",
        },
    });
}

const readBody = readJsonBody;

const cookie = readCookie;

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

async function handler(request) {
    const token = cookie(request, COOKIE.session);
    const session = token ? verifySession(token) : null;
    if (!session || session.role !== ROLE.owner) {
        return json(401, { error: "unauthorized" });
    }

    if (!isConfigured()) {
        return json(503, { error: "supabase_not_configured" });
    }

    // Opening a grant URL sets the cookie. Kept on this endpoint so the whole
    // grant flow lives in one file.
    if (request.method === "GET") {
        const grant = query(request, "t");
        if (!grant) return json(400, { error: "missing_token" });

        const rows = await db.select(
            "dev_access",
            `?token=eq.${encodeURIComponent(grant)}&active=eq.true&select=id,expires_at&limit=1`,
        );
        if (!Array.isArray(rows) || rows.length === 0) {
            return json(403, { error: "invalid_or_revoked" });
        }
        if (rows[0].expires_at && new Date(rows[0].expires_at).getTime() < Date.now()) {
            return json(403, { error: "expired" });
        }

        db.patch("dev_access", `?id=eq.${rows[0].id}`, {
            last_used_at: new Date().toISOString(),
            use_count: (Number(rows[0].use_count) || 0) + 1,
        }).catch(() => {});

        const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        headers.append("Set-Cookie", serializeCookie(COOKIE.session, grant, cookieOptionsFor(request)));

        return new Response(
            `<!doctype html><meta charset="utf-8"><title>Stilledev · access</title>` +
            `<body style="margin:0;background:#060e13;color:#dfe7ea;font:400 13px/1.7 ui-monospace,monospace;display:grid;place-items:center;min-height:100vh">` +
            `<div style="text-align:center;letter-spacing:.18em;text-transform:uppercase;padding:2rem">` +
            `<p style="color:#9fe8dc">Stilledev</p><p>Access granted. This browser now holds the full site.</p>` +
            `<p><a href="/" style="color:#9fe8dc">Enter</a></p></div>`,
            { status: 200, headers },
        );
    }

    if (request.method !== "POST") {
        return json(405, { error: "method_not_allowed" });
    }

    let body;
    try {
        body = await readBody(request);
    } catch {
        return json(400, { error: "bad_request" });
    }

    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!EMAIL.test(email) || email.length > 254) {
        return json(400, { error: "invalid_email" });
    }

    const days = Math.min(Math.max(Number(body.days) || 30, 1), 365);
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    const grant = devToken();

    try {
        // A superseded grant is revoked before the new one is written, so one
        // address never has two live tokens disagreeing about expiry.
        await db.patch(
            "dev_access",
            `?email_key=eq.${encodeURIComponent(email.toLowerCase())}&active=eq.true`,
            { active: false, revoked_at: new Date().toISOString() },
        ).catch(() => {});

        await db.insert("dev_access", {
            email,
            label: typeof body.label === "string" ? body.label.slice(0, 80) : null,
            token: grant,
            active: true,
            expires_at: expiresAt,
        });

        await db.insert("admin_events", {
            action: "grant-dev",
            detail: { email_hint: email.replace(/^(.{1}).*@/, "$1***@"), days },
        }).catch(() => {});

        return json(200, {
            ok: true,
            email,
            days,
            expiresAt,
            token: grant,
            link: `${origin(request)}/api/admin/grant-dev?t=${encodeURIComponent(grant)}`,
        });
    } catch (error) {
        console.error("[grant-dev] failed:", String(error.message || "").slice(0, 200));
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
