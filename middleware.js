// © 2026 Stilledev. All rights reserved.
//
// The pre-launch gate.
//
// This is the security boundary. Everything the client does — the scroll
// boundary, the 404 on a restricted route, the hidden links — is presentation.
// The actual decision about what a visitor may receive is made here, on the
// server, before the bytes leave it.
//
// What it protects:
//
//   /oliver-profile/**        the WebGL scene bundle: the 3D environment, the
//                             avatar, Prometheus-era assets, every shader
//   /oliver-stille*           the profile page and its project routes
//   /_next, /chunks, GLB,     anything the scene needs to run
//     textures, audio
//
// What it must never touch:
//
//   /legal/**                 public, required
//   /, /assets/css, fonts,     the teaser itself
//     favicon, meta images
//   /api/auth/**              the login endpoint
//   /api/release              the countdown's clock
//
// Failing closed: if the release config or the session secret is broken, a
// protected request is refused rather than served.

// No @vercel/edge import and no root package.json: middleware that returns
// nothing lets the request through untouched, which is all next() ever did.
// Removing the dependency is the difference between this file running on the
// edge and failing to build there.
import { isPreLaunch, COOKIE } from "./lib/release.mjs";
// Not lib/session.mjs: that file imports node:crypto, which does not exist in
// the Edge runtime. Importing it here made every request fail with
// MIDDLEWARE_INVOCATION_FAILED. The edge verifier uses Web Crypto and is
// checked against the authority on every build.
import { verifySessionEdge } from "./lib/session-edge.mjs";

export const config = {
    // Everything except the API (which does its own checking) and the static
    // files that are unmistakably public. The matcher runs first, so this list
    // should be generous: the checks below are the real gate.
    matcher: "/((?!api/).*)",
};

// The studio page is the teaser, and it is a WebGL scene. It needs its own
// shaders, geometry, data, music and video to run at all: gating those would
// not restrict the projects, it would black out the page. The restricted sets
// below are the ones that belong to the profile app and the project scenes.
const PUBLIC_PREFIXES = [
    "/assets/css/",
    "/assets/js/",
    "/assets/images/",
    "/assets/fonts/",
    "/assets/meta/",
    "/assets/shaders/",
    "/assets/geometry/",
    "/assets/data/",
    "/assets/music/",
    "/assets/video/",
    "/legal",
    "/fonts/",
    "/_legal/",
];

const PUBLIC_FILES = new Set([
    "/",
    "/index.html",
    "/robots.txt",
    "/favicon.ico",
    "/sitemap.xml",
    "/manifest.json",
]);

// The scene and everything that only exists to run it.
const RESTRICTED_PREFIXES = [
    "/oliver-profile",
    "/oliver-stille",
    // The studio page names its projects section "work"; the engine navigates
    // there as the section becomes current. A direct visit is a direct request
    // for the projects, so it is answered by the teaser at the top.
    "/work",
    "/chunks/",
    "/assets/models/",
    "/assets/sounds/",
    "/assets/videos/",
    "/assets/textures/",
    "/assets/js/oliver-profile",
];

function pathOf(request) {
    const { pathname } = new URL(request.url);
    // Trailing slashes must not create a bypass: /oliver-stille/ is the same
    // resource as /oliver-stille.
    return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function isRestricted(pathname) {
    return RESTRICTED_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(prefix + "/") || pathname.startsWith(prefix));
}

function isPublic(pathname) {
    if (PUBLIC_FILES.has(pathname)) return true;
    return PUBLIC_PREFIXES.some(prefix => pathname.startsWith(prefix));
}

async function hasDeveloperSession(request) {
    try {
        const token = request.cookies.get(COOKIE.session);
        if (!token) return false;
        // A signed session that is also in public-preview mode is treated as a
        // visitor: the owner asked for a way to see exactly what the public
        // sees, and that must include not receiving the restricted bytes.
        if (request.cookies.get(COOKIE.preview) === "1") return false;
        return (await verifySessionEdge(token)) !== null;
    } catch {
        // Missing secret or malformed cookie: refuse rather than guess.
        return false;
    }
}

export default async function middleware(request) {
    try {
        return await handle(request);
    } catch (error) {
        // Nothing here may take the whole site down. If the gate itself breaks,
        // the landing page must still load; restricted paths must still refuse.
        // The message is surfaced so a runtime failure is readable instead of
        // an opaque 500 MIDDLEWARE_INVOCATION_FAILED with no detail.
        let pathname = "/";
        try { pathname = pathOf(request); } catch { /* unparseable url */ }
        const message = `${error && error.name}: ${error && error.message}`;
        try {
            if (isPublic(pathname)) return;
        } catch { /* fall through to the refusal below */ }
        return new Response(`Stilledev gate error\n${message}\n\n${(error && error.stack) || ""}`, {
            status: 503,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Stilledev-Gate-Error": "1",
            },
        });
    }
}

async function handle(request) {
    const pathname = pathOf(request);

    let preLaunch;
    try {
        preLaunch = isPreLaunch();
    } catch {
        // If we cannot tell what mode we are in, protected content stays closed.
        preLaunch = true;
    }

    if (!preLaunch) return;

    // Developers get the real site, byte for byte.
    if (await hasDeveloperSession(request)) return;

    if (isPublic(pathname)) return;

    if (isRestricted(pathname)) {
        // A restricted document is not merely hidden, it is absent: the visitor
        // gets the teaser shell, which then plays the short "you're early"
        // moment. Assets get a plain 404 so a direct URL cannot be mined.
        const wantsDocument = request.headers.get("accept")?.includes("text/html");
        if (wantsDocument) {
            const url = new URL(request.url);
            url.pathname = "/index.html";
            url.search = "";
            const response = await fetch(url);
            // Copy the type, not the framing. content-length and
            // content-encoding describe the bytes the fetch received, which are
            // not the bytes this Response will send: keeping them truncates or
            // double-decodes the body. Everything else is passed through.
            const headers = new Headers();
            for (const name of ["content-type", "content-language", "vary"]) {
                const value = response.headers.get(name);
                if (value) headers.set(name, value);
            }
            // Never let a restricted response be cached and handed to someone
            // else, and never let it be indexed.
            headers.set("Cache-Control", "private, no-store, max-age=0");
            headers.set("X-Robots-Tag", "noindex, nofollow");
            headers.set("X-Stilledev-Gate", "prelaunch");
            return new Response(response.body, { status: 200, headers });
        }
        return new Response("Not found", {
            status: 404,
            headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
        });
    }

    // Everything else in pre-launch is part of the teaser (the SPA routes all
    // resolve to index.html). Let it through, uncached, so the client gate can
    // do its work without a stale copy surviving the release.
    return;
}
