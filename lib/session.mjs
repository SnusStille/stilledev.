// © 2026 Stilledev. All rights reserved.
//
// Sessions: signing, verification, passwords, and roles.
//
// No third-party dependency, on purpose. The project has no root package.json
// and adding a dependency tree to a static site build to get an HMAC would be
// the wrong trade. node:crypto has everything needed: scrypt for passwords,
// HMAC-SHA256 for the token, timingSafeEqual for both.
//
// Three kinds of access exist, and they are not the same thing:
//
//   owner    the admin panel. One person. The password is STILLEDEV_DEV_PASSWORD_HASH.
//   dev      the full site, everything unlocked. The owner has it always;
//            anybody else has it only while a row in dev_access says so.
//   visitor  the pre-launch site as the public sees it.
//
// A token says who it is for and what it may do, and it is signed, so neither
// can be edited by the person holding it. Whether a `dev` token is still
// allowed is re-checked against the database on every request — revoking a
// developer takes effect immediately, not in thirty days.
//
// Server only.

import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { header } from "./request.mjs";

const scryptAsync = promisify(scrypt);

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

export const ROLE = {
    owner: "owner",
    dev: "dev",
};

function secret() {
    const value = process.env.STILLEDEV_SESSION_SECRET;
    if (!value || value.length < 32) {
        // A missing secret must never degrade into "everyone is a developer".
        // Throwing here makes the login endpoint fail closed and visibly.
        throw new Error("STILLEDEV_SESSION_SECRET is missing or too short (min 32 chars)");
    }
    return value;
}

function sign(payload) {
    return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/**
 * A session token is `<issuedAt>.<nonce>.<subject>.<role>.<hmac>`.
 *
 * Stateless, because Vercel functions are frozen between requests and do not
 * share memory — an in-memory session table would log people out at random.
 * The HMAC covers every field, so neither the subject nor the role can be
 * changed by the holder. Changing STILLEDEV_SESSION_SECRET revokes every
 * session at once, which is the emergency logout.
 *
 * `subject` is an email address for a guest developer, or "owner". It contains
 * no characters outside [A-Za-z0-9._%+-@] in practice; it is base64url encoded
 * anyway so the token stays a single URL-safe string.
 */
export function createSession(now = Date.now(), { subject = "owner", role = ROLE.owner } = {}) {
    const issuedAt = String(now);
    const nonce = randomBytes(12).toString("base64url");
    const who = Buffer.from(String(subject), "utf8").toString("base64url");
    const payload = `${issuedAt}.${nonce}.${who}.${role}`;
    return `${payload}.${sign(payload)}`;
}

/**
 * Returns { issuedAt, subject, role } or null if the token is absent, forged,
 * malformed or expired.
 */
export function verifySession(token, now = Date.now()) {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 5) return null;

    const [issuedAt, nonce, who, role, mac] = parts;
    const payload = `${issuedAt}.${nonce}.${who}.${role}`;

    let expected;
    try {
        expected = sign(payload);
    } catch {
        return null;
    }

    const a = Buffer.from(mac);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    const issued = Number(issuedAt);
    if (!Number.isFinite(issued)) return null;
    // Clock skew: a token from the future is not accepted.
    if (issued > now + 60_000) return null;
    if (now - issued > SESSION_MS) return null;

    if (role !== ROLE.owner && role !== ROLE.dev) return null;

    let subject;
    try {
        subject = Buffer.from(who, "base64url").toString("utf8");
    } catch {
        return null;
    }
    if (!subject) return null;

    return { issuedAt: issued, subject, role };
}

/**
 * Verifies a submitted password against STILLEDEV_DEV_PASSWORD_HASH.
 *
 * The stored value is `scrypt$<N>$<r>$<p>$<saltB64>$<hashB64>`. Only the hash
 * ever exists in the environment or in the repository; the plaintext password
 * was used once, to produce it, and is not recorded anywhere.
 */
export async function verifyPassword(submitted) {
    const stored = process.env.STILLEDEV_DEV_PASSWORD_HASH;
    if (!stored) throw new Error("STILLEDEV_DEV_PASSWORD_HASH is not configured");

    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") {
        throw new Error("STILLEDEV_DEV_PASSWORD_HASH is malformed");
    }
    const [, sN, sR, sP, saltB64, hashB64] = parts;
    const N = Number(sN);
    const r = Number(sR);
    const p = Number(sP);
    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(hashB64, "base64");

    const derived = await scryptAsync(String(submitted ?? ""), salt, expected.length, {
        N,
        r,
        p,
        maxmem: 128 * N * r * 2,
    });

    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
}

/**
 * Produces a hash in the format verifyPassword expects.
 *
 * Run once, locally, to create the value that goes into Vercel:
 *
 *   node --input-type=module -e "import('./lib/session.mjs').then(async m => console.log(await m.hashPassword(process.env.NEWPW)))"
 *
 * The password is read from an environment variable rather than typed on the
 * command line so it never lands in shell history.
 */
export async function hashPassword(password, { N = 16384, r = 8, p = 1 } = {}) {
    const salt = randomBytes(16);
    const derived = await scryptAsync(password, salt, 32, { N, r, p, maxmem: 128 * N * r * 2 });
    return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

/** A token for a guest developer. Unguessable, URL-safe, 32 bytes. */
export function devToken() {
    return randomBytes(32).toString("base64url");
}

export const SESSION = {
    days: SESSION_DAYS,
    ms: SESSION_MS,
};

/**
 * Cookie attributes. HttpOnly so script cannot read it, Secure so it never
 * crosses plain HTTP, SameSite=Lax so it is sent on top-level navigation back
 * to the site (which is how the iPhone flow works) but not on cross-site POSTs.
 */
export function cookieOptions(maxAgeMs = SESSION_MS) {
    return {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: Math.floor(maxAgeMs / 1000),
    };
}

/**
 * Cookie options for a specific request, with the Domain attribute set when
 * — and only when — the request is coming from the real site.
 *
 * A host-only cookie on the apex is deleted by the redirect to www: the
 * browser sends apex cookies to the apex, the apex answers 308, and the new
 * request never carries what was just set. The session, the devmode switch
 * and the preview flag all lived exactly there, which is how "signed in"
 * became "visitor" between two requests. Scoping to .stilledev.se keeps the
 * cookie alive across that hop and sends it to every subdomain of the site —
 * and nowhere else: localhost and any other host get no Domain at all, so
 * local development still accepts its own cookies.
 */
export function cookieOptionsFor(request, maxAgeMs = SESSION_MS) {
    const options = cookieOptions(maxAgeMs);
    const url = String(request.url || "");
    const urlHost = url.startsWith("https://") || url.startsWith("http://") ? new URL(url).hostname : "";
    const headerHost = String(header(request, "host") || "").replace(/:[0-9]+$/, "");
    if ([urlHost, headerHost].some(host => /(^|\.)stilledev\.se$/i.test(host))) {
        options.domain = ".stilledev.se";
    }
    return options;
}

/** Replace the domain cookie and remove an older host-only copy of it. */
export function replaceAccessCookie(name, value, options) {
    const current = serializeCookie(name, value, options);
    if (!options.domain) return [current];
    return [serializeCookie(name, "", { ...options, domain: undefined, maxAge: 0 }), current];
}

/** The Set-Cookie header value. Kept here so every endpoint serialises it the same way. */
export function serializeCookie(name, value, options = {}) {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
    parts.push(`Path=${options.path || "/"}`);
    if (options.domain) parts.push(`Domain=${options.domain}`);
    if (options.httpOnly) parts.push("HttpOnly");
    if (options.secure) parts.push("Secure");
    if (options.sameSite) {
        const map = { lax: "Lax", strict: "Strict", none: "None" };
        parts.push(`SameSite=${map[options.sameSite] || "Lax"}`);
    }
    return parts.join("; ");
}
