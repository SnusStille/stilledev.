// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping-node/ — the same body as api/ping-node.mjs, but at a path whose
// route is derived from a directory instead of a file name.
//
// /api/ping-node.mjs answers, /api/ping.mjs does not, and both are .mjs files
// exporting a default handler. The difference that is left is how the route is
// registered. If this answers where /api/ping does not, the mapping from file
// to route is what is broken, not the handler and not the runtime.


import { writeTo, isNodeResponse } from "../../lib/respond.mjs";
function handler(request, response) {
    if (!response) {
        return new Response(JSON.stringify({ pong: "dir" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }
    response.statusCode = 200;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ pong: "dir", at: Date.now() }));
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
