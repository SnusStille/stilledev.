// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping-node — the same answer as /api/ping, written the other way.
//
// Every handler in this project returns a Web `Response`. The one handler that
// predates that convention, api/conversation.mjs, takes (req, res) and writes
// with res.end(). Production answers / and /admin instantly and never answers
// any /api/ request at all — it hangs until the client gives up — and a hang is
// what a request looks like when the platform is handed a return value it does
// not know how to finish.
//
// So: same body, Node's way. If this answers and /api/ping does not, the
// runtime is not picking up `return new Response(...)`, and the fix is to pin
// the runtime rather than to rewrite twenty handlers.


import { writeTo, isNodeResponse } from "../lib/respond.mjs";
function handler(request, response) {
    // Tolerate being called with only a request, which is how the runtime test
    // exercises every handler's start-up path.
    if (!response) {
        return new Response(JSON.stringify({ pong: "node", at: Date.now() }), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8" },
        });
    }
    response.statusCode = 200;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.end(JSON.stringify({ pong: "node", at: Date.now() }));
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
