// © 2026 Stilledev. All rights reserved.
//
// Which endpoint did the visitor ask for?
//
// This exists because the answer is genuinely ambiguous, and because reading
// the wrong field of the request made two buttons in the admin panel fail in
// two different ways.
//
// The project has eight serverless functions. Vercel's Hobby plan allows
// twelve, and going over it fails the build while production keeps serving the
// previous deployment — so the count is guarded, and adding a ninth file to
// answer /api/auth/logout is not free. Instead one function answers three
// paths, and vercel.json rewrites the two new ones onto it:
//
//     /api/auth/session   →  api/auth/session.mjs   (the file itself)
//     /api/auth/logout    →  api/auth/session.mjs   (reverse proxy)
//     /api/auth/preview   →  api/auth/session.mjs   (reverse proxy)
//
// A rewrite is a reverse proxy: the function is invoked at the *destination*.
// So `request.url` says "/api/auth/session" even when the browser asked for
// "/api/auth/logout", and splitting the path — which is what this code used to
// do — reports the wrong endpoint every time.
//
// The original path survives in exactly one place worth trusting: the header
// the platform forwards from the client-facing request. Two spellings are
// consulted because the name differs between Vercel's proxy layers, and a
// direct call to the function (a local harness, a test) has neither, in which
// case the URL is the only truth and it is correct.

/**
 * The last path segment the visitor asked for: "session", "logout", "preview".
 * Returns "" when nothing usable is present.
 */
export function endpointName(request) {
    if (!request) return "";

    const candidates = [
        "x-vercel-forwarded-path",
        "x-original-url",
        "x-invoke-path",
    ];

    const headers = request.headers;
    if (headers) {
        const read = (name) => (typeof headers.get === "function" ? headers.get(name) : headers[name]);
        for (const name of candidates) {
            const value = read(name);
            if (!value) continue;
            const named = lastSegment(String(value));
            // Only a segment this endpoint actually answers. A proxy that
            // stamps something else — a health path, an asset — must not be
            // able to steer the handler at a different action.
            if (named && ACTIONS.has(named)) return named;
        }
    }

    // The client's own statement, then the URL.
    const hinted = actionHint(request);
    if (hinted) return hinted;

    const named = lastSegment(String(request.url || ""));
    return named;
}

const ACTIONS = new Set(["session", "logout", "preview"]);

/* ------------------------------------------------------------------ *
 * The third reading: a marker the client sets
 * ------------------------------------------------------------------ *
 *
 * Neither the URL nor a platform header can be relied on, and this is worth
 * being blunt about rather than clever:
 *
 *   - The URL is the destination, because a rewrite is a reverse proxy. It
 *     says "session" for every one of the three.
 *   - The forwarded-path header is not guaranteed to exist at all. Vercel
 *     strips most request headers at the edge, and which of them survive has
 *     changed more than once. Naming three spellings is a reasonable bet, not
 *     a contract.
 *
 * So the client says which action it wants in a cookie, on the same origin,
 * in a request it is already making to the identical destination. A cookie is
 * not a header the platform has an opinion about: it is forwarded because the
 * browser sent it, and it is the one thing here that behaves the same on every
 * runtime. It is readable and settable by any script on the page, which is
 * fine — it chooses between three actions the caller is allowed to ask for,
 * and every one of them still checks the session for itself.
 *
 * Only a name, never an argument. An unknown value is ignored and falls back
 * to the URL. Nothing here can widen access: "preview" narrows it, and "logout"
 * only ever clears.
 */
export const ACTION_COOKIE = "stilledev_auth_action";

export function actionHint(request) {
    const jar = (request && (request.headers && request.cookies)) || null;
    if (jar && typeof jar.get === "function") {
        const found = jar.get(ACTION_COOKIE);
        if (found && ACTIONS.has(found)) return found;
    }
    const raw = readHeader(request, "cookie") || "";
    const match = new RegExp("(?:^|;)\\s*" + ACTION_COOKIE + "=([^;]*)").exec(raw);
    if (!match) return "";
    const value = decodeURIComponent(match[1]);
    return ACTIONS.has(value) ? value : "";
}

function readHeader(request, name) {
    const headers = request && request.headers;
    if (!headers) return null;
    if (typeof headers.get === "function") return headers.get(name);
    return headers[name] ?? null;
}

function lastSegment(value) {
    const path = value.split("?")[0].split("#")[0];
    return path.split("/").filter(Boolean).pop() || "";
}
