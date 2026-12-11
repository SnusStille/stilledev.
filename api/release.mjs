// © 2026 Stilledev. All rights reserved.
//
// GET /api/release
//
// The countdown's clock. The client is told the exact epoch to count to and
// whether the site is currently locked. It is deliberately not trusted for
// anything: a visitor who edits the response can make their own countdown say
// whatever they like, and it changes nothing, because the gate in middleware.js
// asks the server the same question on every request.
//
// Cached briefly — long enough to keep the endpoint cheap on a shared edge,
// short enough that the release itself is never more than a minute stale. At
// the release the middleware stops gating immediately regardless of this cache,
// so the countdown disappearing slightly late can never mean content is late.

import { releaseInfo } from "../lib/release.mjs";
import { writeTo, isNodeResponse } from "../lib/respond.mjs";

async function handler(request) {
    if (request.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET" } });
    }

    let info;
    try {
        info = releaseInfo();
    } catch {
        return new Response(JSON.stringify({ error: "unavailable" }), {
            status: 500,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
    }

    return new Response(JSON.stringify(info), {
        status: 200,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            // public: the answer is the same for everybody and contains no
            // session data. 60s keeps it cheap without ever being meaningfully
            // out of date.
            "Cache-Control": "public, max-age=60, s-maxage=60",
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
