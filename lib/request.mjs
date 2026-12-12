// © 2026 Stilledev. All rights reserved.
//
// Reading a header from either kind of request.
//
// Vercel has moved its Node functions onto the Web-standard Request, where
// request.headers is a Headers instance and the only way to read anything is
// .get(). The older Node-style request had a plain object. Code written against
// one shape silently reads undefined on the other —
//
//     const raw = request.headers.cookie || "";   // undefined on a Request
//
// — and the symptom is a valid session cookie that the server reports as
// missing. That is exactly what happened here: the owner could sign in, the
// cookie was set, the browser sent it, and every request after that behaved as
// if it had not. The panel said "wrong key" about a key that was correct.

export function header(request, name) {
    const headers = request && request.headers;
    if (!headers) return null;
    if (typeof headers.get === "function") return headers.get(name);
    return headers[name.toLowerCase()] ?? headers[name] ?? null;
}

export function cookies(request) {
    const raw = header(request, "cookie") || "";
    const jar = {};
    raw.split(";").forEach(function (part) {
        const trimmed = part.trim();
        if (!trimmed) return;
        const eq = trimmed.indexOf("=");
        if (eq === -1) return;
        jar[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
    });
    return jar;
}

export function cookie(request, name) {
    const value = cookies(request)[name];
    if (value === undefined) return null;
    try {
        return decodeURIComponent(value);
    } catch (error) {
        return value;
    }
}

export function clientIp(request) {
    return header(request, "x-vercel-forwarded-for")
        || header(request, "x-forwarded-for")
        || "unknown";
}

/**
 * The origin this request arrived on: "https://stilledev.se".
 *
 * `request.url` is an absolute URL on the Web-standard Request and, on the
 * Node runtime, only the path. `new URL()` therefore throws on one of them and
 * the handler 500s before it can answer. This resolves both, and falls back to
 * the Host header so a link handed back to the owner always points at the
 * domain they are actually using.
 */
export function origin(request) {
    const raw = String((request && request.url) || "");
    if (/^https?:\/\//i.test(raw)) {
        try {
            return new URL(raw).origin;
        } catch (error) {
            /* fall through to the header */
        }
    }
    const host = header(request, "x-forwarded-host") || header(request, "host");
    if (!host) return "";
    const proto = header(request, "x-forwarded-proto")
        || (/^(localhost|127\.)/.test(host) ? "http" : "https");
    return `${proto}://${host}`;
}

/** The query string parameters, from whichever URL shape the runtime supplied. */
export function query(request, name) {
    const raw = String((request && request.url) || "");
    const index = raw.indexOf("?");
    if (index === -1) return null;
    const params = new URLSearchParams(raw.slice(index + 1));
    return params.get(name);
}
