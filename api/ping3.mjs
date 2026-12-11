// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping3 — a named function declaration, not a default export.
//
// Every function that answers in production is declared `function handler`
// and exported at the bottom. Every function that hangs is declared
// `export default ...` inline. If this answers where its twin does not, the
// difference is the declaration form, not the code and not the cache.

import { adapt } from "../lib/respond.mjs";

function handler() {
    return new Response(JSON.stringify({ pong: "named", at: Date.now() }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
}

export default adapt(handler);
