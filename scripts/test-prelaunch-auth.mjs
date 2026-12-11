import { createSession, verifySession, hashPassword, verifyPassword, cookieOptions } from "../lib/session.mjs";

// A throwaway password. The real developer key never appears in this repo: it
// is provisioned straight into Vercel as a scrypt hash, and this file exists
// only to prove the hashing and verification path works.
const TEST_PASSWORD = "correct horse battery staple";

let pass = 0, fail = 0;
const check = (name, ok) => { if (ok) { pass++; } else { fail++; console.log("  ✗", name); } };

// A deterministic secret so the test is not affected by the sandbox's env.
process.env.STILLEDEV_SESSION_SECRET = "x".repeat(48);

// --- session round trip
const token = createSession(Date.now());
check("a fresh session verifies", verifySession(token) !== null);
check("a tampered token is rejected", verifySession(token.slice(0, -4) + "AAAA") === null);
check("an empty token is rejected", verifySession("") === null);
check("a token with no dots is rejected", verifySession("garbage") === null);

// --- expiry
const old = Date.now() - 31 * 86400000;
const oldToken = createSession(old);
check("a 31-day-old session is rejected", verifySession(oldToken) === null);
const young = Date.now() - 29 * 86400000;
check("a 29-day-old session is accepted", verifySession(createSession(young)) !== null);

// --- forged issue time (rewriting the timestamp without the HMAC)
const [, nonce] = token.split(".");
check("a rewritten issue time is rejected", verifySession(`${Date.now()}.${nonce}.${token.split(".")[2]}`) === null);

// --- password
const hash = await hashPassword(TEST_PASSWORD);
process.env.STILLEDEV_DEV_PASSWORD_HASH = hash;
check("hash has the expected shape", hash.startsWith("scrypt$16384$8$1$"));
check("the hash contains no plaintext", !hash.includes(TEST_PASSWORD));
check("the right password verifies", (await verifyPassword(TEST_PASSWORD)) === true);
check("a wrong password is rejected", (await verifyPassword(TEST_PASSWORD.toUpperCase())) === false);
check("an empty password is rejected", (await verifyPassword("")) === false);

// --- password through the env var, the way production does it
check("env-var path verifies", (await verifyPassword(TEST_PASSWORD)) === true);
check("env-var path rejects", (await verifyPassword("nope")) === false);

// --- missing secret fails closed
delete process.env.STILLEDEV_SESSION_SECRET;
check("a missing session secret throws rather than allowing", (() => {
  try { createSession(); return false; } catch { return true; }
})());

// --- cookie attributes
const opts = cookieOptions();
check("session cookie is HttpOnly", opts.httpOnly === true);
check("session cookie is Secure", opts.secure === true);
check("session cookie is SameSite=Lax", opts.sameSite === "lax");
check("session lasts 30 days", opts.maxAge === 30 * 86400);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
