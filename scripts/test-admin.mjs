// © 2026 Stilledev. All rights reserved.
//
// The admin surface.
//
// Two things must be true and neither is visible from reading the code:
//
//   1. The panel must not be reachable without an owner session, and it must
//      not be advertised to anyone who lacks one. A visitor who guesses the URL
//      must get the same answer as for any other restricted path.
//   2. A guest granted Devmode must get the site but never the panel. The two
//      privileges are different, and the gate has to keep them apart.
//
// Run: node scripts/test-admin.mjs

process.env.STILLEDEV_SESSION_SECRET = "test-secret-that-is-at-least-32-chars-long";
process.env.STILLEDEV_PRELAUNCH_MODE = "locked";
process.env.STILLEDEV_RELEASE_AT = "2027-01-01T00:00:00+01:00";

const { default: middleware } = await import("../middleware.js");
const { createSession, verifySession, ROLE, devToken } = await import("../lib/session.mjs");

let pass = 0;
const failures = [];

function check(name, condition, detail) {
    if (condition) pass += 1;
    else failures.push(detail ? `${name} — ${detail}` : name);
}

function request(pathname, options = {}) {
    const headers = new Map(Object.entries(options.headers || {}));
    const cookies = new Map(Object.entries(options.cookies || {}));
    return {
        url: `https://stilledev.se${pathname}`,
        method: options.method || "GET",
        headers: { get: name => headers.get(name.toLowerCase()) ?? null },
        cookies: { get: name => cookies.get(name) ?? null },
    };
}

const html = { accept: "text/html,application/xhtml+xml" };
const owner = createSession(Date.now(), { subject: "owner", role: ROLE.owner });
const guest = createSession(Date.now(), { subject: "someone@example.com", role: ROLE.dev });

/* ------------------------------------------------------------------ *
 * The panel is for the owner
 * ------------------------------------------------------------------ */

{
    const anonymous = await middleware(request("/admin", { headers: html }));
    check("a visitor does not receive the admin panel",
        anonymous !== undefined, "middleware must answer, not pass through");
    check("a visitor is told nothing about it",
        !anonymous || !/admin/i.test(anonymous.headers.get("x-stilledev-gate") || ""),
        "the gate header must not name the panel");

    const asGuest = await middleware(request("/admin", { headers: html, cookies: { stilledev_dev: guest } }));
    check("a guest developer does not receive the admin panel",
        asGuest !== undefined, "Devmode and owner access are different privileges");

    const asOwner = await middleware(request("/admin", { headers: html, cookies: { stilledev_dev: owner } }));
    check("the owner receives the admin panel", asOwner === undefined,
        "returning nothing is how middleware hands the request on");
}

/* ------------------------------------------------------------------ *
 * The owner also gets the site
 * ------------------------------------------------------------------ */

{
    const site = await middleware(request("/work", { headers: html, cookies: { stilledev_dev: owner } }));
    check("the owner receives the restricted site", site === undefined);

    const guestSite = await middleware(request("/legal", { headers: html, cookies: { stilledev_dev: guest } }));
    check("Legal stays public for everyone", guestSite === undefined);
}

/* ------------------------------------------------------------------ *
 * Roles cannot be forged
 * ------------------------------------------------------------------ */

{
    const parsed = verifySession(owner);
    check("an owner token carries the owner role", parsed && parsed.role === "owner");
    check("an owner token names its subject", parsed && parsed.subject === "owner");

    const devParsed = verifySession(guest);
    check("a guest token carries the dev role", devParsed && devParsed.role === "dev");
    check("a guest token names the person", devParsed && devParsed.subject === "someone@example.com");

    // Rewriting the role in the token must invalidate it, since the HMAC
    // covers every field.
    const parts = owner.split(".");
    const tampered = parts.map((part, index) => (index === 3 ? "dev" : part)).join(".");
    check("the role cannot be edited out of a token", verifySession(tampered) === null);

    // Likewise the subject.
    // "attacker" rather than "owner" — a real change, so the HMAC must fail.
    const other = Buffer.from("attacker", "utf8").toString("base64url");
    const tamperedSubject = owner.split(".").map((part, index) => (index === 2 ? other : part)).join(".");
    check("the subject cannot be edited out of a token", verifySession(tamperedSubject) === null);

    check("an unknown role is refused",
        verifySession(createSession(Date.now()).split(".").map((p, i) => (i === 3 ? "root" : p)).join(".")) === null);

    check("a guest token is unguessable",
        devToken().length >= 40 && devToken() !== devToken());
}

/* ------------------------------------------------------------------ *
 * The admin surface is not advertised
 * ------------------------------------------------------------------ */

{
    const { readFileSync } = await import("node:fs");
    const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    check("the site does not link to the panel", !/href="\/admin/.test(index));
    check("the site does not mention the panel in markup", !/\/admin\b/.test(index));

    // robots.txt is optional; if present it must not invite crawlers in.
    let robots = "";
    try {
        robots = readFileSync(new URL("../robots.txt", import.meta.url), "utf8");
    } catch {
        robots = "";
    }
    if (robots) {
        check("robots.txt does not invite crawlers into the panel", !/Allow:\s*\/admin/i.test(robots));
    }
}

/* ------------------------------------------------------------------ */

if (failures.length) {
    console.error(`\n${failures.length} failed, ${pass} passed\n`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
