// © 2026 Stilledev. All rights reserved.
//
// GET /api/release
//
// The countdown's clock. The client is told the exact epoch to count to and
// whether the site is currently locked. It is deliberately not trusted for
// anything: a visitor who edits the response can make their own countdown say
// whatever they like, and it changes nothing, because the gate in middleware.js
// asks the server the same question on every request.
//
// Cached briefly — long enough to keep the endpoint cheap on a shared edge,
// short enough that the release itself is never more than a minute stale.
//
// ---------------------------------------------------------------------------
// This file is also the deployment's canary, and that is why it is written the
// way it is. The admin panel could not reach the API in production while every
// local test passed; the endpoints that answered were the ones that did the
// least. So this one now writes its answer in the plainest way the Node runtime
// accepts — no async, no await, no Response on the Node path, no import beyond
// this file — and reports which stage it reached, so a failure says where it
// stopped instead of saying nothing at all.
//
// The release clock itself is inlined for the same reason: a module that fails
// to load throws before the handler can report anything, and "the import threw"
// is not a thing you can see from the outside. scripts/test-release.mjs asserts
// that this copy and lib/release.mjs agree.
// ---------------------------------------------------------------------------

const DEFAULT_RELEASE_AT = "2027-01-01T00:00:00+01:00";
const MODES = ["auto", "locked", "live"];

function releaseAt() {
    const raw = process.env.STILLEDEV_RELEASE_AT || DEFAULT_RELEASE_AT;
    const parsed = new Date(raw);
    if (isNaN(parsed.getTime())) return new Date(DEFAULT_RELEASE_AT);
    return parsed;
}

function mode() {
    const raw = String(process.env.STILLEDEV_PRELAUNCH_MODE || "auto").trim().toLowerCase();
    return MODES.indexOf(raw) === -1 ? "auto" : raw;
}

function isPreLaunch(now) {
    const current = mode();
    if (current === "live") return false;
    if (current === "locked") return true;
    return (now === undefined ? Date.now() : now) < releaseAt().getTime();
}

function info() {
    const at = releaseAt();
    return {
        releaseAt: at.toISOString(),
        releaseAtMs: at.getTime(),
        preLaunch: isPreLaunch(),
        mode: mode(),
    };
}

export default function handler(request, response) {
    const started = Date.now();

    // The Web runtime: there is nothing to write to, so return the answer.
    if (!response || typeof response.end !== "function") {
        if (request && request.method !== "GET") {
            return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET" } });
        }
        return new Response(JSON.stringify(info()), {
            status: 200,
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, max-age=60",
            },
        });
    }

    // The Node runtime: write for ourselves, synchronously.
    try {
        if (request && request.method && request.method !== "GET") {
            response.statusCode = 405;
            response.setHeader("Allow", "GET");
            response.end("Method Not Allowed");
            return;
        }
        const body = JSON.stringify(info());
        response.statusCode = 200;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "public, max-age=60");
        response.setHeader("X-Stilledev-Ms", String(Date.now() - started));
        response.end(body);
    } catch (error) {
        response.statusCode = 500;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(JSON.stringify({
            error: "release_failed",
            detail: String(error && error.message).slice(0, 160),
            node: process.version,
        }));
    }
}
