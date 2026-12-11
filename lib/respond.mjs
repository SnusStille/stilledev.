// © 2026 Stilledev. All rights reserved.
//
// One handler shape that works on either runtime.
//
// Every handler in this project is written the Web-standard way: it takes a
// Request and returns a Response. That is what the runtime test exercises, what
// the docs describe, and what a reader expects.
//
// Vercel's Node runtime does not always agree. Its build log says
//
//   Warning: Node.js functions are compiled from ESM to CommonJS
//
// and on this project the functions it compiles that way accept a Node-style
// (request, response) pair, expect the handler to write to `response`, and do
// not send a returned Response on the handler's behalf. A handler that returns
// one therefore writes nothing, and the request hangs until the client gives
// up — no error, no status, no log. That is the exact shape of the fault that
// made the admin panel report "could not reach the server" while every local
// test passed: locally a Response is the answer, in production it was a
// conversation nobody finished.
//
// `adapt` makes one handler work in both places. The handler keeps returning a
// Response; `adapt` writes it out when it is given something to write to, and
// returns it untouched when it is not. Neither path is a special case, and
// nothing in the handlers has to know which runtime it is on.

/** Turn whatever a handler produced into a Response. */
function asResponse(result) {
    if (result instanceof Response) return result;
    if (result === undefined || result === null) {
        return new Response(null, { status: 204 });
    }
    if (typeof result === "object") {
        return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8" },
        });
    }
    return new Response(String(result), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}

/** Is this a Node-style ServerResponse we are expected to write to? */
function isWritable(response) {
    return Boolean(response)
        && typeof response === "object"
        && typeof response.end === "function"
        && typeof response.setHeader === "function";
}

export function adapt(handler) {
    return async function adapted(request, response) {
        const result = await handler(request, response);

        // The Web runtime: the Response is the answer.
        if (!isWritable(response)) return result;

        // The handler wrote for itself (res.end, or a stream piped to res).
        if (response.writableEnded || response.headersSent) return;

        const answer = asResponse(result);

        response.statusCode = answer.status;

        answer.headers.forEach(function (value, key) {
            if (key.toLowerCase() === "set-cookie") return;
            try {
                response.setHeader(key, value);
            } catch (error) {
                // A header the runtime refuses is not worth failing the
                // response over; the body and the status still matter.
            }
        });

        // Set-Cookie must stay a list. A Headers object collapses several
        // cookies into one unless it is asked for them individually, and the
        // session cookie was silently lost that way once already.
        const cookies = typeof answer.headers.getSetCookie === "function"
            ? answer.headers.getSetCookie()
            : [];
        if (cookies.length > 0) {
            response.setHeader("Set-Cookie", cookies);
        } else {
            const single = answer.headers.get("set-cookie");
            if (single) response.setHeader("Set-Cookie", single);
        }

        // A body of null (204, 304) must not be written as the string "null".
        if (answer.status === 204 || answer.status === 304) {
            response.end();
            return;
        }

        response.end(await answer.text());
    };
}

export default adapt;

/**
 * Write a Response to a Node ServerResponse. Returns nothing.
 *
 * Extracted so the exported wrapper can stay a plain, non-async function —
 * the shape Vercel's Node runtime accepts without argument — and start the
 * work itself instead of being awaited by the platform.
 */
export function writeTo(response, answer) {
    if (response.writableEnded || response.headersSent) return;
    response.statusCode = answer.status;
    answer.headers.forEach(function (value, key) {
        if (key.toLowerCase() === "set-cookie") return;
        try { response.setHeader(key, value); } catch (error) { /* ignore */ }
    });
    const cookies = typeof answer.headers.getSetCookie === "function" ? answer.headers.getSetCookie() : [];
    if (cookies.length > 0) {
        response.setHeader("Set-Cookie", cookies);
    } else {
        const single = answer.headers.get("set-cookie");
        if (single) response.setHeader("Set-Cookie", single);
    }
    if (answer.status === 204 || answer.status === 304) {
        response.end();
        return;
    }
    answer.text().then(function (text) { response.end(text); });
}

/** True when this is a Node ServerResponse we are expected to write to. */
export function isNodeResponse(response) {
    return Boolean(response)
        && typeof response === "object"
        && typeof response.end === "function"
        && typeof response.setHeader === "function";
}
