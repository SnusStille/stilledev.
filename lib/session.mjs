// © 2026 Stilledev. All rights reserved.
//
// Developer sessions: signing, verification and password checking.
//
// No third-party dependency, on purpose. The project has no root package.json
// and adding a dependency tree to a static site build to get an HMAC would be
// the wrong trade. node:crypto has everything needed: scrypt for the password,
// HMAC-SHA256 for the session token, and timingSafeEqual for both.
//
// Server only.

import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

function secret() {
    const value = process.env.STILLEDEV_SESSION_SECRET;
    if (!value || value.length < 32) {
        // A missing secret must never degrade into "everyone is a developer".
        // Throwing here makes the login endpoint fail closed and visibly.
        throw new Error("STILLEDEV_SESSION_SECRET is missing or too short (min 32 chars)");
    }
    return value;
}

function b64url(buffer) {
    return Buffer.from(buffer).toString("base64url");
}

function sign(payload) {
    return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/**
 * A session token is `<issuedAt>.<nonce>.<hmac>`.
 *
 * Stateless on purpose: Vercel functions are frozen between requests and do not
 * share memory, so an in-memory session table would log the owner out at
 * random. The HMAC covers the issue time, so expiry is enforced server-side
 * without a store, and changing STILLEDEV_SESSION_SECRET revokes every session
 * at once — which is the emergency logout.
 */
export function createSession(now = Date.now()) {
    const issuedAt = String(now);
    const nonce = randomBytes(12).toString("base64url");
    const payload = `${issuedAt}.${nonce}`;
    return `${payload}.${sign(payload)}`;
}

/** Returns the issue time in ms, or null if the token is absent, forged or stale. */
export function verifySession(token, now = Date.now()) {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [issuedAt, nonce, mac] = parts;
    const payload = `${issuedAt}.${nonce}`;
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
    return issued;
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
