// © 2026 Stilledev. All rights reserved.
//
// GET /api/ping2 — the smallest possible answer.
//
// It imports nothing, reads nothing and touches no environment. Its whole job
// is to separate two failures that look identical from outside: a handler that
// is slow or broken (ping answers, the others do not) and a function layer
// that never starts (nothing answers, including this).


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

// The Web runtime gets the Response; the Node runtime gets it written out.
// See lib/respond.mjs for why this is not optional on this project.
export default adapt(handler);
