// © 2026 Stilledev. All rights reserved.
//
// Session verification, for the edge.
//
// lib/session.mjs is the authority: it mints tokens and it verifies them. But
// it imports node:crypto and node:util, and middleware runs in the Edge
// runtime, where neither exists. Importing it from middleware.js is what made
// every request fail with MIDDLEWARE_INVOCATION_FAILED.
//
// So verification is done twice: once with node:crypto for the API routes,
// once with Web Crypto here, for the gate. Two implementations of the same
// check is a real risk, which is why scripts/test-prelaunch-gate.mjs asserts
// that a token from the authority verifies here and that a tampered one does
// not. If the two ever disagree, the build fails.
//
// The token format is deliberately duplicated rather than imported:
// `<issuedAt>.<nonce>.<subject>.<role>.<mac>`, HMAC-SHA256, base64url. Changing it in one place
// and not the other is exactly what the test exists to catch.

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;

function secretBytes() {
    const value = process.env.STILLEDEV_SESSION_SECRET;
    if (!value || value.length < 32) {
        throw new Error("STILLEDEV_SESSION_SECRET is missing or too short (min 32 chars)");
    }
    return new TextEncoder().encode(value);
}

function base64url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(text) {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    const binary = atob(padded + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

/** Equal-length comparison that does not short-circuit on the first difference. */
function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
}

let cachedKey = null;
let cachedSecret = null;

async function hmacKey() {
    const raw = secretBytes();
    // Cache within an invocation; the key is derived from the same secret.
    const id = String(raw.length);
    if (cachedKey && cachedSecret === id) return cachedKey;
    cachedKey = await crypto.subtle.importKey(
        "raw",
        raw,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    cachedSecret = id;
    return cachedKey;
}

/**
 * Returns the issue time in ms, or null if the token is absent, forged, or
 * older than the session window. Never throws: a broken secret, a malformed
 * cookie and a missing Web Crypto all resolve to "not a developer", which is
 * the safe answer at the gate.
 */
export async function verifySessionEdge(token, now = Date.now()) {
    if (typeof token !== "string" || token.length === 0) return null;

    // <issuedAt>.<nonce>.<subject>.<role>.<mac>
    const parts = token.split(".");
    if (parts.length !== 5) return null;

    const [issuedAt, nonce, subject, role, mac] = parts;
    if (!issuedAt || !nonce || !subject || !role || !mac) return null;
    if (role !== "owner" && role !== "dev") return null;

    let key;
    try {
        key = await hmacKey();
    } catch {
        return null;
    }

    let expected;
    let received;
    try {
        const payload = new TextEncoder().encode(`${issuedAt}.${nonce}.${subject}.${role}`);
        const signature = await crypto.subtle.sign("HMAC", key, payload);
        expected = base64url(new Uint8Array(signature));
        received = mac;
    } catch {
        return null;
    }

    // Compare the encoded forms directly: both are base64url of the same 32
    // bytes, so a plain string comparison would work, but doing it on bytes
    // keeps this identical in shape to the node-side check.
    if (!constantTimeEqual(fromBase64url(expected), fromBase64url(received))) return null;

    const issued = Number(issuedAt);
    if (!Number.isFinite(issued)) return null;

    // A token from the future is not accepted; a token older than the window
    // has expired.
    if (issued - CLOCK_SKEW_MS > now) return null;
    if (now - issued > SESSION_MS) return null;

    let who = "";
    try {
        who = new TextDecoder().decode(fromBase64url(subject));
    } catch {
        return null;
    }
    if (!who) return null;

    return { issuedAt: issued, subject: who, role };
}
