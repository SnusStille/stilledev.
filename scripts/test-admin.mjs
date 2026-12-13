// © 2026 Stilledev. All rights reserved.
//
// The admin surface.
//
// Two things must be true and neither is visible from reading the code:
//
//   1. The shell must be reachable by anybody — it holds the sign-in form, and
//      that form is the only way to obtain an owner session — while every piece
//      of data behind it stays owner-only. This used to assert the opposite,
//      and the assertion was satisfiable only by making the panel impossible to
//      log into.
//   2. A guest granted Devmode must get the site but never the panel. The two
//      privileges are different, and the gate has to keep them apart.
//
// Run: node scripts/test-admin.mjs

process.env.STILLEDEV_SESSION_SECRET = "test-secret-that-is-at-least-32-chars-long";
process.env.STILLEDEV_PRELAUNCH_MODE = "locked";
process.env.STILLEDEV_RELEASE_AT = "2027-01-01T00:00:00+01:00";

const { default: middleware } = await import("../middleware.js");
const { createSession, verifySession, ROLE, devToken } = await import("../lib/session.mjs");
const { readFile } = await import("node:fs/promises");

// The panel's actual markup, so "carries no data" is checked against the file
// rather than asserted from memory.
async function shellBody() {
    return readFile(new URL("../admin/index.html", import.meta.url), "utf8");
}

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
    // The shell is public and the data is not.
    //
    // This block used to assert that a visitor must not receive the panel, and
    // the assertion was satisfied by answering with the teaser. That made the
    // panel unreachable for everybody: the sign-in form lives at /admin, the
    // form is the only way to obtain an owner session, and the middleware
    // refused to serve /admin without one. The owner typed /admin and got the
    // landing page, with no way to learn why.
    const anonymous = await middleware(request("/admin", { headers: html }));
    check("a visitor can reach the sign-in form",
        anonymous === undefined,
        "without this the owner cannot log in at all — the form is the only door");

    const shell = await shellBody();
    // The tables are empty placeholders and every list is filled by script.
    // The check is that the shell contains no pre-rendered row of real data:
    // no email address, no grant link, no release list entry.
    check("the panel's shell carries no data of its own",
        // `name@example.com` is the input's placeholder; a real address in
        // the markup would be a grants table rendered without a session.
        !/placeholder="name@example\.com"[\s\S]*?<td[^>]*>[^<]*@(?!example\.com)/.test(shell) &&
        !/data-grant-link[^>]*>[^<]+</.test(shell),
        "everything behind the form arrives from /api/admin/*, which checks the session");
    check("the shell's tables start empty",
        /<tbody><tr><td[^>]*>Loading…/.test(shell),
        "a filled table in the markup would be data served without a session");
    check("the shell asks for a password and nothing else",
        /type="password"/.test(shell));

    const asGuest = await middleware(request("/admin", { headers: html, cookies: { stilledev_dev: guest } }));
    check("a guest developer also reaches the form",
        asGuest === undefined,
        "the form refuses them; the page is not the secret");

    const asOwner = await middleware(request("/admin", { headers: html, cookies: { stilledev_dev: owner } }));
    check("the owner receives the admin panel", asOwner === undefined,
        "returning nothing is how middleware hands the request on");

    // Only the exact shell passes. Anything below it is still restricted.
    const deeper = await middleware(request("/admin/keys.json", { headers: html }));
    check("nothing deeper under /admin is served",
        deeper !== undefined, "only the shell path itself passes through");
}

/* ------------------------------------------------------------------ *
 * The owner also gets the site
 * ------------------------------------------------------------------ */

{
    const site = await middleware(request("/work", {
        headers: html,
        cookies: { stilledev_dev: owner, stilledev_devmode: "1" },
    }));
    check("the owner receives the restricted site with Devmode on", site === undefined);

    const noDev = await middleware(request("/work", { headers: html, cookies: { stilledev_dev: owner } }));
    check("without Devmode the owner gets the teaser like a visitor", noDev !== undefined);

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
