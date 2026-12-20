// © 2026 Stilledev. All rights reserved.
//
// The pre-launch gate.
//
// This is the security boundary. Everything the client does — the scroll
// boundary, the countdown, the hidden links — is presentation. The decision
// about what a visitor may receive is made here, before the bytes leave the
// server.
//
// ONE FILE, NO IMPORTS. That is not a style preference, it is a requirement.
// Vercel compiles this file to CommonJS and require()s its dependencies. A
// relative import of an .mjs file fails at runtime, on every request, with:
//
//   Error [ERR_REQUIRE_ESM]: require() of ES Module /var/task/lib/release.mjs
//   Application exited with code 1.
//   500 MIDDLEWARE_INVOCATION_FAILED
//
// None of that is visible at build time. So the two things this file needs —
// the release decision and session verification — are inlined below. Their
// canonical versions live in lib/release.mjs and lib/session-edge.mjs, used by
// the API routes and the tests. scripts/test-prelaunch-gate.mjs asserts that
// this copy and those files agree, so the duplication cannot drift silently.
//
// The same rule covers the panel's release override: site_config is read
// inline, straight from PostgREST with the service key, because a relative
// import of the helper would fail exactly like the ones above. No rows, no
// table, no database — the deploy's environment decides, as it always did.
//
// What it protects:
//
//   /oliver-profile/**        the WebGL scene bundle: the 3D environment, the
//                             avatar, every shader
//   /oliver-stille*           the Labs page and every project route
//   /work                     the studio page's projects section
//   /chunks, models, audio,   anything only the profile app needs to run
//     textures
//
// What it must never touch:
//
//   /legal/**                 public, required
//   /, /assets/**             the teaser itself, including the scene's own
//                             shaders, geometry, data, music and video. Gating
//                             those would not restrict the projects, it would
//                             black out the page.
//   /api/**                   excluded by the matcher
//
// Failing closed: if the release config or the session secret is broken, a
// protected request is refused rather than served. Failing safe: if this whole
// function throws, the landing page still loads.

/* ------------------------------------------------------------------ *
 * Release clock — inlined from lib/release.mjs
 * ------------------------------------------------------------------ */

var DEFAULT_RELEASE_AT = "2027-01-15T00:00:00+01:00";
var MODES = ["auto", "locked", "live"];

function releaseAt() {
    var raw = process.env.STILLEDEV_RELEASE_AT || DEFAULT_RELEASE_AT;
    var parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return new Date(DEFAULT_RELEASE_AT);
    return parsed;
}

function mode() {
    var raw = String(process.env.STILLEDEV_PRELAUNCH_MODE || "auto").trim().toLowerCase();
    return MODES.indexOf(raw) === -1 ? "auto" : raw;
}

function isPreLaunch(now) {
    var current = mode();
    if (current === "live") return false;
    if (current === "locked") return true;
    return (now === undefined ? Date.now() : now) < releaseAt().getTime();
}

var COOKIE = { session: "stilledev_dev", preview: "stilledev_preview", devmode: "stilledev_devmode" };

/* ------------------------------------------------------------------ *
 * Session verification — inlined from lib/session-edge.mjs
 *
 * Web Crypto, because node:crypto does not exist on the edge. Async, because
 * crypto.subtle is; the caller awaits it.
 * ------------------------------------------------------------------ */

var SESSION_MS = 30 * 24 * 60 * 60 * 1000;
var CLOCK_SKEW_MS = 5 * 60 * 1000;

function secretBytes() {
    var value = process.env.STILLEDEV_SESSION_SECRET;
    if (!value || value.length < 32) {
        throw new Error("STILLEDEV_SESSION_SECRET is missing or too short (min 32 chars)");
    }
    return new TextEncoder().encode(value);
}

function base64url(bytes) {
    var binary = "";
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(text) {
    var padded = text.replace(/-/g, "+").replace(/_/g, "/");
    var pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    var binary = atob(padded + pad);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
}

/**
 * Returns the issue time in ms, or null if the token is absent, forged or
 * stale. Never throws: a broken secret, a malformed cookie and a missing Web
 * Crypto all resolve to "not a developer", which is the safe answer here.
 */
async function verifySession(token, now) {
    if (typeof token !== "string" || token.length === 0) return null;

    // <issuedAt>.<nonce>.<subject>.<role>.<mac>
    var parts = token.split(".");
    if (parts.length !== 5) return null;

    var issuedAt = parts[0];
    var nonce = parts[1];
    var subject = parts[2];
    var role = parts[3];
    var mac = parts[4];
    if (!issuedAt || !nonce || !subject || !role || !mac) return null;

    var expected;
    try {
        var key = await crypto.subtle.importKey(
            "raw",
            secretBytes(),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign"],
        );
        var signature = await crypto.subtle.sign(
            "HMAC",
            key,
            new TextEncoder().encode(issuedAt + "." + nonce + "." + subject + "." + role),
        );
        expected = base64url(new Uint8Array(signature));
    } catch (error) {
        return null;
    }

    if (!constantTimeEqual(fromBase64url(expected), fromBase64url(mac))) return null;

    if (role !== "owner" && role !== "dev") return null;

    var issued = Number(issuedAt);
    if (!isFinite(issued)) return null;

    var reference = now === undefined ? Date.now() : now;
    if (issued - CLOCK_SKEW_MS > reference) return null;
    if (reference - issued > SESSION_MS) return null;

    var who = "";
    try {
        who = new TextDecoder().decode(fromBase64url(subject));
    } catch (error) {
        return null;
    }
    if (!who) return null;

    return { issuedAt: issued, subject: who, role: role };
}

/* ------------------------------------------------------------------ *
 * Route tables
 * ------------------------------------------------------------------ */

var PUBLIC_PREFIXES = [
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

var PUBLIC_FILES = [
    "/", "/index.html", "/robots.txt", "/favicon.ico", "/sitemap.xml", "/manifest.json"
];

// Retired discovery pages must never fall through to the SPA catch-all under
// their old URLs. pathOf() removes a trailing slash before this table is read.
var RETIRED_PATHS = [
    "/oliver-stille/about", "/oliver-stille-about.html",
    "/create-website", "/create-website.html",
    "/skapa-hemsida", "/skapa-hemsida.html"
];

// The admin panel is not part of the site's information architecture. It is not
// linked from anywhere, it is not in the sitemap, and a visitor who guesses the
// URL gets the same answer as for any other restricted path: the teaser. The
// form behind it is useless without the password, but there is no reason to
// confirm that the page exists.
var OWNER_PREFIXES = ["/admin"];

var RESTRICTED_PREFIXES = [
    "/labs",
    "/oliver-profile",
    "/ecosystem",
    "/oliver-stille",
    "/work",
    "/chunks/",
    "/assets/models/",
    "/assets/sounds/",
    "/assets/videos/",
    "/assets/video/budai-showcase.",
    "/assets/meta/stillemaklarna-social.jpg",
    "/assets/textures/",
    "/assets/js/oliver-profile",
];

function pathOf(request) {
    var pathname = new URL(request.url).pathname;
    // A trailing slash must not create a bypass: /oliver-stille/ is the same
    // resource as /oliver-stille.
    return pathname.length > 1 && pathname.slice(-1) === "/" ? pathname.slice(0, -1) : pathname;
}

function isLabsAlias(pathname) {
    return pathname === "/labs" || pathname === "/labs.html";
}

function labsRedirect(destination) {
    return new Response(null, {
        status: 307,
        headers: { Location: destination, "Cache-Control": "private, no-store", Vary: "Cookie" },
    });
}

function readCookie(request, name) {
    // Match lib/request.mjs on the actual Cookie header. Older host-only
    // cookies can share a name with the domain cookie during migration.
    var raw = request.headers.get("cookie");
    if (raw !== null && raw !== undefined) {
        var value;
        var parts = raw.split(";");
        for (var i = 0; i < parts.length; i++) {
            var part = parts[i].trim();
            var separator = part.indexOf("=");
            if (separator !== -1 && part.slice(0, separator) === name) value = part.slice(separator + 1);
        }
        try {
            return value === undefined ? null : decodeURIComponent(value);
        } catch (error) {
            return value;
        }
    }
    var entry = request.cookies && request.cookies.get(name);
    return entry && typeof entry === "object" ? entry.value : entry;
}

function isRestricted(pathname) {
    for (var i = 0; i < RESTRICTED_PREFIXES.length; i++) {
        var prefix = RESTRICTED_PREFIXES[i];
        if (pathname === prefix || pathname.indexOf(prefix + "/") === 0 || pathname.indexOf(prefix) === 0) return true;
    }
    return false;
}

function isOwnerPath(pathname) {
    for (var i = 0; i < OWNER_PREFIXES.length; i++) {
        var prefix = OWNER_PREFIXES[i];
        if (pathname === prefix || pathname.indexOf(prefix + "/") === 0) return true;
    }
    return false;
}

function isPublic(pathname) {
    if (PUBLIC_FILES.indexOf(pathname) !== -1) return true;
    for (var i = 0; i < PUBLIC_PREFIXES.length; i++) {
        if (pathname.indexOf(PUBLIC_PREFIXES[i]) === 0) return true;
    }
    return false;
}

/**
 * Is this request allowed the whole site?
 *
 * Two kinds of session qualify: the owner, and a guest developer the owner
 * granted access to. A guest's token is signed and cannot be forged, but it is
 * also re-checked against the database here, on every request, so revoking
 * somebody takes effect on their next page load rather than whenever their
 * thirty-day token happens to expire.
 *
 * The grant is checked on protected requests only, including the assets
 * the Labs application needs to render.
 *
 * Everything here fails closed. No secret, no database, a malformed cookie and
 * a suspended fetch all resolve to "not a developer".
 */
async function hasDeveloperSession(request) {
    try {
        var token = readCookie(request, COOKIE.session);
        if (!token) return false;

        // A signed session in public-preview mode is treated as a visitor: the
        // owner asked to see exactly what the public sees, and that must
        // include not receiving the restricted bytes.
        if (readCookie(request, COOKIE.preview) === "1") return false;

        var session = await verifySession(token);
        if (!session) return false;

        // The owner is named in the environment, not in the database — but
        // a session alone does not open the restricted paths. The Labs page
        // (and everything else in this list) is Devmode-only by the owner's
        // own rule: the panel writes stilledev_devmode when Devmode is on,
        // and a signed-in owner browsing as the public stays out with the
        // visitors. The cookie is unsigned, so it can only ever narrow a
        // session, never replace one.
        if (session.role === "owner") return readCookie(request, COOKIE.devmode) === "1";

        // A guest developer. Ask the database whether the grant still stands.
        return await guestStillAllowed(token);
    } catch (error) {
        return false;
    }
}

/**
 * Asks Supabase whether the guest's grant is still active.
 *
 * Returns false when Supabase is not configured,
 * which means a deployment without it simply has no guest developers — the
 * owner is unaffected, because the owner never reaches this function.
 */
async function guestStillAllowed(token) {
    // Trimmed here too: a dashboard paste that kept its trailing newline would
    // otherwise make every guest look signed out, with nothing to point at.
    var base = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
    var key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!base || !key) return false;

    try {
        var url = base +
            "/rest/v1/dev_access?token=eq." + encodeURIComponent(token) +
            "&active=eq.true&select=id,expires_at&limit=1";

        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, 1500);

        var response = await fetch(url, {
            headers: { apikey: key, Authorization: "Bearer " + key },
            signal: controller.signal,
        });
        clearTimeout(timer);

        if (!response.ok) return false;
        var rows = await response.json();
        if (!Array.isArray(rows) || rows.length === 0) return false;

        var expires = rows[0].expires_at;
        if (expires && new Date(expires).getTime() < Date.now()) return false;

        return true;
    } catch (error) {
        return false;
    }
}

/* ------------------------------------------------------------------ *
 * The gate
 * ------------------------------------------------------------------ */

export var config = {
    // Everything except the API, which does its own checking. The checks below
    // are the real gate; this only decides what reaches them.
    matcher: "/((?!api/).*)",
};

/**
 * What a restricted path returns.
 *
 * A restricted document is not merely hidden, it is absent: the visitor gets
 * the teaser page, which then plays the short moment. Assets get a plain 404 so
 * a direct URL cannot be mined. Both branches are identical for every
 * restricted path, including /admin, so that nothing can be learned from
 * comparing them.
 */
function releaseDay(at) {
    var instant = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : releaseAt();
    var date = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Stockholm", year: "2-digit", month: "2-digit", day: "2-digit"
    }).format(instant);
    return date.split("-").reverse().join("-");
}

async function restrictedAnswer(request, at) {
    var pathname = pathOf(request);
    var file = /\.[a-z0-9]+$/i.test(pathname) && !/\.html?$/i.test(pathname);
    var wantsDocument = !file && String(request.headers.get("accept") || "").indexOf("text/html") !== -1;

    if (wantsDocument) {
        var url = new URL(request.url);
        url.pathname = "/index.html";
        url.search = "";

        // The teaser is the landing page. Fetching it back from our own origin
        // is the cheapest way to get exactly the bytes a visitor would get —
        // but it is a network call, and a network call is a thing that fails.
        // When it does, the visitor must still receive the teaser rather than
        // an error page: the whole point of this branch is that a restricted
        // document is answered with the landing page, and "the landing page
        // could not be fetched" is not an answer.
        var response;
        try {
            // The preview has its own Vercel session. Carry it only to the
            // same origin and keep any sign-in redirect out of the teaser.
            var cookie = request.headers.get("cookie");
            response = await fetch(url, {
                headers: cookie ? { Cookie: cookie } : {},
                redirect: "manual",
                cache: "no-store",
            });
            if (!response.ok || response.redirected ||
                !(response.headers.get("content-type") || "").includes("text/html")) {
                throw new Error("teaser unavailable");
            }
        } catch (error) {
            return new Response(
                "<!doctype html><meta charset=\"utf-8\"><title>Stilledev</title>" +
                "<meta name=\"robots\" content=\"noindex\">" +
                "<body style=\"margin:0;background:#000;color:#8b9aa1;" +
                "font:12px/1.6 ui-monospace,monospace;display:grid;place-items:center;" +
                "min-height:100vh;text-align:center\">" +
                "<p>Release date " + releaseDay(at) + "<br><a href=\"/\" style=\"color:#9fe8dc\">Stilledev</a></p>",
                {
                    status: 200,
                    headers: {
                        "Content-Type": "text/html; charset=utf-8",
                        "Cache-Control": "private, no-store, max-age=0",
                        "X-Robots-Tag": "noindex, nofollow",
                        "X-Stilledev-Gate": "prelaunch",
                    },
                },
            );
        }

        // Copy the type, not the framing. content-length and content-encoding
        // describe the bytes the fetch received, not the bytes this Response
        // sends: keeping them truncates or double-decodes the body.
        var headers = new Headers();
        var carried = ["content-type", "content-language", "vary"];
        for (var i = 0; i < carried.length; i++) {
            var value = response.headers.get(carried[i]);
            if (value) headers.set(carried[i], value);
        }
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

/* The release as the panel has it. site_config holds one row per
 * overridden value; a missing row, a missing table and an unreachable
 * database all mean the same thing — the deploy's environment decides,
 * which is the answer this file gave before the panel existed. Cached for
 * a minute so a scroll of requests costs one lookup, not one per request. */
var releaseConfig = { at: 0, rows: null };

async function releaseOverride() {
    var base = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
    var service = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!base || !service) return null;
    var now = Date.now();
    if (releaseConfig.rows !== null && now - releaseConfig.at < 60000) return releaseConfig.rows;
    try {
        var answer = await fetch(base + "/rest/v1/site_config?select=key,value&limit=20", {
            headers: { apikey: service, Authorization: "Bearer " + service },
            signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout
                ? AbortSignal.timeout(2500)
                : undefined,
        });
        if (!answer.ok) throw new Error("site_config " + answer.status);
        var list = await answer.json();
        var rows = {};
        if (Array.isArray(list)) {
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].key) {
                    rows[String(list[i].key)] = String(list[i].value == null ? "" : list[i].value);
                }
            }
        }
        releaseConfig = { at: Date.now(), rows: rows };
    } catch (error) {
        releaseConfig = { at: Date.now(), rows: {} };
    }
    return releaseConfig.rows;
}

/** The role on the session cookie, or null. Never throws. */
async function sessionRole(request) {
    try {
        var token = readCookie(request, COOKIE.session);
        if (!token) return null;
        var session = await verifySession(token);
        return session ? session.role : null;
    } catch (error) {
        return null;
    }
}

async function handle(request) {
    var pathname = pathOf(request);
    if (RETIRED_PATHS.indexOf(pathname) !== -1) {
        return new Response(null, {
            status: 308,
            headers: { Location: "/", "Cache-Control": "public, max-age=3600", "X-Robots-Tag": "noindex, nofollow" },
        });
    }
    var labsAlias = isLabsAlias(pathname);
    // Older browsers may still replay the previous permanent redirect.
    var legacyLabs = pathname === "/" && new URL(request.url).searchParams.get("labs") === "development";

    // Public documents and non-restricted assets never depend on the release
    // clock. Avoid a cold database/config lookup before serving them. The
    // !isRestricted guard is essential where public and protected asset
    // prefixes overlap (for example BudAI video or Labs JS).
    if (!labsAlias && !legacyLabs && isPublic(pathname) && !isRestricted(pathname)) return;

    var preLaunch;
    try {
        // The panel's word, when there is one; the deploy's environment,
        // when there is not. An unreadable override value fails closed —
        // gate up — for the same reason an unreadable mode does.
        var override = await releaseOverride();
        var mode = String((override && override.mode) || "").trim().toLowerCase();
        var at = String((override && override.release_at) || "").trim();
        if (mode === "live") {
            preLaunch = false;
        } else if (mode === "locked") {
            preLaunch = true;
        } else if (at) {
            var atMs = Date.parse(at);
            preLaunch = Number.isNaN(atMs) ? true : atMs > Date.now();
        } else {
            preLaunch = isPreLaunch();
        }
    } catch (error) {
        // If we cannot tell what mode we are in, protected content stays closed.
        preLaunch = true;
    }

    // The WebGL router handles taps in place. A cold link opens the
    // corresponding full project instead of resetting to the Work carousel.
    // Previous tool links continue to work, but both tools now live inside BudAI.
    if (/^\/(work|oliver-stille\/project)\/(automate|scan)$/.test(pathname)) {
        if (!preLaunch || await hasDeveloperSession(request)) return labsRedirect("/ecosystem/?mode=" + pathname.split("/").pop());
        return labsRedirect("/work?locked=1");
    }
    if (["/work/custom-websites","/work/quick-fixes","/work/launch-check","/work/budai"].includes(pathname)) {
        if (!preLaunch || await hasDeveloperSession(request)) return labsRedirect("/oliver-stille/project/" + pathname.slice(6));
        return labsRedirect("/work?locked=1");
    }

    // Released: the gate is over, every path behaves normally.
    if (!preLaunch) return labsAlias || legacyLabs ? labsRedirect("/oliver-stille") : undefined;

    // The admin panel answers to the owner alone. A guest developer granted
    // Devmode gets the whole site, but not this.
    //
    // The document itself is served to everybody, and that is deliberate. It
    // used to be answered with the teaser like any other restricted path, on
    // the theory that a guessed URL should learn nothing. The theory left the
    // panel unreachable: /admin is where the sign-in form lives, the form is
    // the only way to obtain an owner session, and the middleware refused to
    // serve /admin without an owner session. Nobody could ever log in. The
    // owner typed /admin and got the landing page, twice, with no way to
    // discover why.
    //
    // So the shell is public and the data is not. The page is a form and no
    // content: everything in it arrives from /api/admin/*, which still checks
    // the owner session on every call. A stranger who loads /admin sees a
    // password field that will refuse them, and learns nothing else.
    if (isOwnerPath(pathname)) {
        if (pathname === "/admin" || pathname === "/admin/index.html") return;
        var role = await sessionRole(request);
        if (role === "owner") return;
        return await restrictedAnswer(request, at);
    }

    if (labsAlias || legacyLabs) {
        if (await hasDeveloperSession(request)) return labsRedirect("/oliver-stille");
        return labsAlias ? labsRedirect("/?labs=development") : undefined;
    }

    if (isRestricted(pathname)) {
        if (await hasDeveloperSession(request)) return;
        // Never bootstrap the scene router with a locked project slug.
        if (/^\/work\/[^/]/.test(pathname)) return labsRedirect("/work?locked=1");
        return await restrictedAnswer(request, at);
    }

    // Everything else is part of the teaser.
    return;
}

export default async function middleware(request) {
    try {
        return await handle(request);
    } catch (error) {
        // A broken gate must never take the site down. The landing page still
        // loads, and the failure is named instead of arriving as an opaque
        // 500 with no explanation.
        var pathname = "/";
        try {
            pathname = pathOf(request);
        } catch (parseError) {
            pathname = "/";
        }

        try {
            if (!isRestricted(pathname) && isPublic(pathname)) return;
        } catch (publicError) {
            // fall through to the refusal
        }

        var message = error && error.name ? error.name + ": " + error.message : String(error);
        return new Response("Stilledev gate error\n" + message, {
            status: 503,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Stilledev-Gate-Error": "1",
            },
        });
    }
}
