// © 2026 Stilledev. All rights reserved.
//
// GET    /api/config    the release as the site is actually running it
//
// /api/release is the canary: a clock that reads only the deploy's
// environment, tested to stay that way, so something always answers even
// when the database is gone. This endpoint is its counterpart for the
// panel's benefit — the same answer unless the owner has changed the
// release from the admin panel, in which case the panel's value wins.
//
// The visitor's clock reads this so a date changed at the panel shows on
// the page, and the server-side gate reads the same rows, so the page and
// the gate can never disagree about when the site opens. Nothing here is
// secret: mode and date are printed on the page itself.

import { effectiveRelease, rowsToOverride } from "../lib/release.mjs";
import { db, isConfigured } from "../lib/supabase.mjs";
import { publicPresence } from "../lib/presence.mjs";
import { weather } from "../lib/gothenburg.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

async function override() {
    if (!isConfigured()) return null;
    try {
        return rowsToOverride(await db.select("site_config", "?select=key,value&limit=20"));
    } catch {
        // No table yet, or the database is unreachable: the deploy's
        // environment stands, which is exactly what this answered before.
        return null;
    }
}

async function handler(request) {
    if (new URL(request?.url || "/", "https://stilledev.se").searchParams.get("weather") === "got") return weather();
    /* The release is the reason this endpoint exists, but it is also the one
     * public JSON the site already polls, and the Hobby plan will not allow a
     * separate /api/presence. Presence is the same kind of fact — public,
     * cheap, and true for about ten seconds — so it rides along rather than
     * costing a function. `presence` is additive: the pre-launch layer reads
     * the release fields it has always read and ignores this key. */
    const [release, presence] = await Promise.all([
        override().then(effectiveRelease),
        publicPresence(),
    ]);
    return new Response(JSON.stringify({ ...release, presence }), {
        status: 200,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            // Five seconds: long enough that a handful of refreshes costs
            // nothing, short enough that a panel change shows up while the
            // owner is still looking at the page.
            "Cache-Control": "public, max-age=5",
        },
    });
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
