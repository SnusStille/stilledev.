// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping — the smallest possible answer.
//
// Rewritten in the shape that works: a named handler, adapted for both
// runtimes, exported at the bottom. The previous content of this file has never
// answered in production since the deployment that first broke, while a file
// added afterwards with this shape answers in 230ms.

import { adapt } from "../lib/respond.mjs";

function handler() {
    return new Response(JSON.stringify({ pong: true, at: Date.now() }), {
        status: 200,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
        },
    });
}

export default adapt(handler);
