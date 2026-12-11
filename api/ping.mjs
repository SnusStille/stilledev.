// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping — the smallest possible answer.
//
// Rewritten in the shape that works: a named handler, adapted for both
// runtimes, exported at the bottom. The previous content of this file has never
// answered in production since the deployment that first broke, while a file
// added afterwards with this shape answers in 230ms.

import { writeTo, isNodeResponse } from "../lib/respond.mjs";

function handler() {
    return new Response(JSON.stringify({ pong: true, at: Date.now() }), {
        status: 200,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}

// The shape Vercel's Node runtime accepts: a plain function taking
// (request, response) that writes for itself. A Response is still returned
// untouched on a Web runtime, where there is no response to write to.
export default function exported(request, response) {
    const result = handler(request, response);
    if (!isNodeResponse(response)) return result;
    Promise.resolve(result).then(function (answer) {
        if (answer instanceof Response) writeTo(response, answer);
    }).catch(function (error) {
        if (response.writableEnded || response.headersSent) return;
        response.statusCode = 500;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(JSON.stringify({ error: "handler_failed" }));
    });
}
