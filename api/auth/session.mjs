// © 2026 Stilledev. All rights reserved.
//
// POST /api/auth/logout — clears the session cookie.
// POST /api/auth/preview — signs the owner out of the full site and into the
//                          public preview without destroying the session, so
//                          they can flip back.
// GET  /api/auth/session — tells the client where it stands.

import { COOKIE } from "../../lib/release.mjs";
import { verifySession, cookieOptionsFor } from "../../lib/session.mjs";
import { cookie as readCookie } from "../../lib/request.mjs";
import { endpointName } from "../../lib/endpoint.mjs";
import readJsonBody from "../../lib/body.mjs";
import { writeTo, isNodeResponse } from "../../lib/respond.mjs";

function serialize(name, value, options) {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
    parts.push(`Path=${options.path || "/"}`);
    if (options.domain) parts.push(`Domain=${options.domain}`);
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

/**
 * The action this request names: "session", "logout" or "preview".
 *
 * Read from `request.url`, which on Vercel's Node runtime is only the path
 * ("/api/auth/session"), not an absolute URL — so it cannot be handed to
 * `new URL()`. Splitting the path is all this endpoint ever needed, and it
 * works on either runtime.
 *
 * Which of the three this one is comes from lib/endpoint.mjs, because the URL
 * alone cannot say it. See that file: the answer depends on how the request
 * reached the function, and getting it wrong is how Sign out came to answer
 * 405 while the cookie stayed exactly where it was.
 */
function actionOf(request) {
    return endpointName(request);
}

async function handler(request) {
    let action = actionOf(request);

    /* The action the panel states in the JSON body — { action: "devmode" }
     * is exactly what Enter Devmode sends — and the dispatcher above can
     * never see it: this path's own URL says "session", the forwarded-path
     * header (when the platform sets one at all) says "session", and the
     * action cookie is only set around sign out. Every devmode POST thus
     * landed on the GET-only session branch, answered 405, and the cookie
     * that opens the site was never written — Enter Devmode could not
     * work. The body is read once, here; naming an action from it is all
     * it can do, because every branch below still runs its own checks. */
    let body = null;
    if (request.method === "POST") {
        try {
            body = await readJsonBody(request);
        } catch {
            body = null;
        }
        const named = body && typeof body.action === "string" ? body.action : "";
        if (action === "session" && (named === "devmode" || named === "preview" || named === "logout")) {
            action = named;
        }
    }

    const session = verifySession(readCookie(request, COOKIE.session));
    const authenticated = session !== null;
    const issuedAt = session ? session.issuedAt : 0;
    const options = cookieOptionsFor(request);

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
            preview: authenticated && readCookie(request, COOKIE.preview) === "1",
            // The one state that widens access. Only an owner can set it, and
            // it is cleared by logout along with everything else.
            devmode: authenticated && session.role === "owner" && readCookie(request, COOKIE.devmode) === "1",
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
                serialize(COOKIE.devmode, "", { ...options, maxAge: 0 }),
            ],
        );
    }

    /* Turn the released site on for this browser, or off again.
     *
     * This is the switch the panel was missing. "Enter Devmode" used to clear
     * the preview cookie, which does nothing for an owner — an owner is always
     * signed in as owner, and the pre-launch layer has always treated "signed
     * in" as "this is the owner, stand down". So the button was a no-op and the
     * owner could not leave devmode because they were never in a mode that
     * could be left.
     *
     * The gate now opens only when this cookie is present. Absent is the
     * visitor's view, which is what the owner should see by default. */
    if (action === "devmode") {
        if (!authenticated || session.role !== "owner") return json(403, { error: "owner_only" });
        let enabled = false;
        if (body) {
            enabled = body.devmode === true || body.enabled === true;
        }
        // `serialize` is this file's own — the same shape as lib/session.mjs's
        // serializeCookie, which is NOT imported here. Calling an undefined
        // name threw a ReferenceError on every devmode POST, the wrapper
        // answered 500, and the panel reported "the site is open" while the
        // cookie was never written: Enter Devmode did nothing.
        const cookies = [
            serialize(COOKIE.devmode, enabled ? "1" : "", enabled ? options : { ...options, maxAge: 0 }),
        ];
        // Turning devmode ON also ends public preview. The layer reads the
        // two as a conjunction — devmode opens it, preview shuts it — so a
        // browser holding both stayed gated while the panel said "the site
        // is open in this browser". That is exactly the fault the owner
        // reported: Enter Devmode, open the site, still the gate. One state
        // of looking at a time, and this is the direction that widens
        // access, so it wins and the narrower one is cleared in the same
        // response — no second round trip to get wrong.
        if (enabled) cookies.push(serialize(COOKIE.preview, "", { ...options, maxAge: 0 }));
        return json(200, { ok: true, devmode: enabled }, cookies);
    }

    if (action === "preview") {
        if (!authenticated) return json(401, { error: "not_authenticated" });
        let enabled = false;
        if (body) {
            // Accept either shape: { preview: bool } is what the admin panel
            // sends, { enabled: bool } is what the older client sent.
            enabled = body.preview === true || body.enabled === true;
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
