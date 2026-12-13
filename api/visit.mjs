// © 2026 Stilledev. All rights reserved.
//
// POST /api/visit   { path, referrer }
//
// One page view, one row. Or one heartbeat, one row. Answer 204 and nothing
// else.
//
// Why this is its own file rather than a branch in /api/signup: a page view
// happens on every load by everybody, including crawlers, and a signup
// happens once and matters. Sharing a handler would put the cheap, frequent,
// anonymous thing in the same rate-limit bucket as the rare, deliberate one.
//
// Why it is this small: it is the only endpoint on the site that answers
// anonymous traffic with a database write, so it is the only one that has to
// be boring. It takes a few strings, checks their shape, and writes. The
// presence branch is an upsert on a tab id the client made; it returns
// nothing, reads nothing, and is deleted within minutes. Nothing it returns
// could be used to probe the database.
//
// It is also deliberately quiet about failure. A visit that cannot be stored
// must never break the page that reported it — the visitor is reading the
// site, not filling in a form. Every failure path answers 204 as well, so a
// missing table, a bad key or a rate limit looks like "not recorded" to the
// browser and like nothing at all to the visitor.

import { db, isConfigured } from "../lib/supabase.mjs";
import { channel, cleanPath, today, visitorKey } from "../lib/visits.mjs";
import { heartbeat, signoff } from "../lib/presence.mjs";
import { verifySession, ROLE } from "../lib/session.mjs";
import { COOKIE } from "../lib/release.mjs";
import readJsonBody from "../lib/body.mjs";
import { clientIp, cookie as readCookie } from "../lib/request.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

// A generous ceiling, because a page view is not a credential. The point is to
// stop a script filling the table with a million rows, not to police a visitor
// who reloads. The window is per-IP and lives in memory: a cold start resets
// it, which is fine for the threat being addressed.
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 30;
const buckets = new Map();

function allowed(ip) {
    const key = String(ip || "unknown");
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.until < now) {
        buckets.set(key, { count: 1, until: now + WINDOW_MS });
        if (buckets.size > 4096) {
            for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
        }
        return true;
    }

    bucket.count += 1;
    return bucket.count <= MAX_PER_WINDOW;
}

/** A 204 with no body. Every outcome returns this. */
function quiet() {
    return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
    });
}

async function handler(request) {
    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "content-type",
                "Access-Control-Max-Age": "86400",
            },
        });
    }

    if (request.method !== "POST") {
        return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }

    const ip = clientIp(request);
    if (!allowed(ip)) return quiet();

    // Headless browsers and link previewers announce themselves. Recording
    // them would make the first week of the chart look like a successful
    // launch.
    const agent = String(request.headers?.get?.("user-agent") || "");
    if (/bot|crawler|spider|preview|headless|curl|wget|python-requests/i.test(agent)) {
        return quiet();
    }

    let body;
    try {
        body = await readJsonBody(request);
    } catch {
        return quiet();
    }

    if (!body || typeof body !== "object") return quiet();

    // A password manager or a page restored from bfcache can fire this twice
    // in a second; the rate limit above covers the flood, and this covers the
    // duplicate.
    if (body.duplicate === true) return quiet();

    if (!isConfigured()) return quiet();

    /* A heartbeat, not a page view.
     *
     * This lives here rather than in a new function because the deployment is
     * already at the Hobby plan's ten-handler limit. It is the same kind of
     * request — anonymous, cheap, frequent, never allowed to break the page —
     * and it shares the same per-IP bucket. The two are told apart by one
     * field, and a heartbeat writes a row that is deleted within minutes
     * rather than a visit that is counted for a month.
     *
     * The client makes the id, in sessionStorage, so the server stores no IP
     * and sets no cookie. A tab that closes simply stops beating and falls out
     * of the five-minute window. */
    if (body.presence === true) {
        const visitor = String(body.visitor || "");
        if (!/^[A-Za-z0-9_-]{8,80}$/.test(visitor)) return quiet();

        /* The owner shut the panel. This is not a heartbeat but a sign-off:
         * the desk is empty from this moment, and the public dot says so at
         * once instead of fading out over five minutes. Only a staff row can
         * carry it — a visitor posting `offline` by hand gets exactly nothing
         * — and the moment is kept, so "last active" is a fact rather than a
         * guess. */
        if (body.offline === true) {
            try {
                await signoff({ visitor });
            } catch (error) {
                console.error("[presence] sign-off not recorded:", String(error?.status || error?.message || "").slice(0, 80));
            }
            return quiet();
        }

        // Staff is not self-declared: it is the owner's session or a devmode
        // cookie, both of which this deployment already trusts. A visitor who
        // sends `staff: true` by hand just gets a normal row.
        const token = readCookie(request, COOKIE.session);
        const session = token ? verifySession(token) : null;
        const staff = readCookie(request, COOKIE.devmode) === "1"
            || Boolean(session && session.role === ROLE.owner);

        try {
            await heartbeat({
                visitor,
                path: cleanPath(body.path),
                source: channel(body.referrer),
                staff,
            });
        } catch (error) {
            console.error("[presence] not recorded:", String(error?.status || error?.message || "").slice(0, 80));
        }
        return quiet();
    }

    const day = today();

    try {
        await db.insert("visits", {
            day,
            path: cleanPath(body.path),
            source: channel(body.referrer),
            visitor: visitorKey(ip, day),
        });
    } catch (error) {
        // Logged as a code, never as a row: the whole point of this endpoint is
        // that it stores nothing identifying, and an error message that quotes
        // the body would undo that.
        console.error("[visit] not recorded:", String(error?.status || error?.message || "").slice(0, 80));
    }

    return quiet();
}

export default function exported(request, response) {
    const result = handler(request);
    if (!isNodeResponse(response)) return result;
    Promise.resolve(result).then(function (answer) {
        writeTo(response, answer);
    }).catch(function () {
        try {
            response.statusCode = 204;
            response.end();
        } catch { /* the response is already gone */ }
    });
}
