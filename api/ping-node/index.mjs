// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping-node/ — the same body as api/ping-node.mjs, but at a path whose
// route is derived from a directory instead of a file name.
//
// /api/ping-node.mjs answers, /api/ping.mjs does not, and both are .mjs files
// exporting a default handler. The difference that is left is how the route is
// registered. If this answers where /api/ping does not, the mapping from file
// to route is what is broken, not the handler and not the runtime.


import { adapt } from "../../lib/respond.mjs";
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

// The Web runtime gets the Response; the Node runtime gets it written out.
// See lib/respond.mjs for why this is not optional on this project.
export default adapt(handler);
