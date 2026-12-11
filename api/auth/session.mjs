// © 2026 Stilledev. All rights reserved.
//
// POST /api/auth/logout — clears the session cookie.
// POST /api/auth/preview — signs the owner out of the full site and into the
//                          public preview without destroying the session, so
//                          they can flip back.
// GET  /api/auth/session — tells the client where it stands.

import { COOKIE } from "../../lib/release.mjs";
import { verifySession, cookieOptions } from "../../lib/session.mjs";

function serialize(name, value, options) {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
    parts.push(`Path=${options.path || "/"}`);
    if (options.httpOnly) parts.push("HttpOnly");
    if (options.secure) parts.push("Secure");
    if (options.sameSite) parts.push(`SameSite=${options.sameSite === "lax" ? "Lax" : options.sameSite}`);
    return parts.join("; ");
}

function json(status, body, cookies = []) {
    const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        // The answer depends on the caller's cookie, so it must never be
        // cached and handed to the next visitor.
        "Cache-Control": "no-store, private",
        Vary: "Cookie",
    });
    cookies.forEach(cookie => headers.append("Set-Cookie", cookie));
    return new Response(JSON.stringify(body), { status, headers });
}

function readCookies(request) {
    const header = request.headers.get("cookie") || "";
    const out = {};
    for (const pair of header.split(";")) {
        const index = pair.indexOf("=");
        if (index < 0) continue;
        out[pair.slice(0, index).trim()] = decodeURIComponent(pair.slice(index + 1).trim());
    }
    return out;
}

export default async function handler(request) {
    const url = new URL(request.url);
    const action = url.pathname.split("/").pop();
    const cookies = readCookies(request);
    const session = verifySession(cookies[COOKIE.session]);
    const authenticated = session !== null;
    const issuedAt = session ? session.issuedAt : 0;
    const options = cookieOptions();

    if (action === "session") {
        if (request.method !== "GET") return json(405, { error: "method_not_allowed" });
        return json(200, {
            authenticated,
            // The role decides what the client is allowed to show. It is
            // advisory — every privileged endpoint checks the token again.
            role: session ? session.role : null,
            subject: session ? session.subject : null,
            // "preview" means a signed-in developer is looking at the site as a
            // visitor would.
            preview: authenticated && cookies[COOKIE.preview] === "1",
            daysLeft: authenticated ? Math.max(0, 30 - Math.floor((Date.now() - issuedAt) / 86400000)) : 0,
        });
    }

    if (request.method !== "POST") {
        return json(405, { error: "method_not_allowed" }, []);
    }

    if (action === "logout") {
        return json(
            200,
            { ok: true, authenticated: false },
            [
                serialize(COOKIE.session, "", { ...options, maxAge: 0 }),
                serialize(COOKIE.preview, "", { ...options, maxAge: 0 }),
            ],
        );
    }

    if (action === "preview") {
        if (!authenticated) return json(401, { error: "not_authenticated" });
        let enabled = false;
        try {
            const body = await request.json();
            // Accept either shape: { preview: bool } is what the admin panel
            // sends, { enabled: bool } is what the older client sent.
            enabled = body.preview === true || body.enabled === true;
        } catch {
            enabled = false;
        }
        // Preview is not a privilege escalation — it only ever narrows access —
        // so it does not need its own signature. It is still a cookie the
        // middleware reads, and clearing it is what restores full access.
        return json(
            200,
            { ok: true, preview: enabled },
            [serialize(COOKIE.preview, enabled ? "1" : "", enabled ? options : { ...options, maxAge: 0 })],
        );
    }

    return json(404, { error: "not_found" });
}
