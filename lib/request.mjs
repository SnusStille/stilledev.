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
