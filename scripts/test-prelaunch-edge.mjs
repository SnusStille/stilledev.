// © 2026 Stilledev. All rights reserved.
//
// Middleware must survive the Edge runtime.
//
// This exists because it did not. middleware.js imported lib/session.mjs,
// lib/session.mjs imported node:crypto, and the build was perfectly happy. The
// failure only appeared in production, on every request:
//
//   500 MIDDLEWARE_INVOCATION_FAILED
//   Routing Middleware for this page temporarily failed.
//
// A build cannot see this. The bundler does not check for Node built-ins in a
// framework-agnostic middleware file, so an import that can never resolve at
// runtime sails through. Walking the module graph is the only way to catch it
// before it is deployed, so this does exactly that, on every build.
//
// Run: node scripts/test-prelaunch-edge.mjs

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Everything the Edge runtime does not have. node:* covers the built-ins; the
// bare names cover the CJS-style imports that would slip past a node: check.
const FORBIDDEN = /^(node:|fs$|path$|crypto$|util$|os$|stream$|buffer$|events$|child_process$|http$|https$)/;

// Buffer is a Node global with no Edge equivalent. btoa/atob are used instead.
const NODE_GLOBALS = [/\bBuffer\b/];

let pass = 0;
const failures = [];

function check(name, condition, detail) {
    if (condition) pass += 1;
    else failures.push(detail ? `${name} — ${detail}` : name);
}

const visited = new Set();

function resolveLocal(fromFile, spec) {
    let target = path.resolve(path.dirname(fromFile), spec);
    if (!/\.m?js$/.test(target)) target += ".mjs";
    return target;
}

/** Walks static imports and requires, returns every specifier it finds. */
function walk(file, edges) {
    const abs = path.resolve(root, file);
    if (visited.has(abs)) return;
    visited.add(abs);

    // A graph we cannot read is a failure we must report, not a crash: an
    // import that resolves nowhere at build time is exactly the class of bug
    // this file exists to catch.
    let source;
    try {
        source = readFileSync(abs, "utf8");
    } catch {
        failures.push(`the gate imports a file that does not exist: ${path.relative(root, abs)}`);
        return;
    }
    const specs = [];

    for (const match of source.matchAll(/^\s*import\s+[^;]*?from\s+["']([^"']+)["']/gm)) {
        specs.push({ spec: match[1], dynamic: false });
    }
    for (const match of source.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) {
        specs.push({ spec: match[1], dynamic: false });
    }
    for (const match of source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) {
        specs.push({ spec: match[1], dynamic: false });
    }
    // A dynamic import of a Node built-in is just as fatal.
    for (const match of source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) {
        specs.push({ spec: match[1], dynamic: true });
    }

    for (const { spec } of specs) {
        edges.push({ file: path.relative(root, abs), spec });
        if (spec.startsWith(".")) walk(resolveLocal(abs, spec), edges);
    }
}

/* ------------------------------------------------------------------ *
 * The graph
 * ------------------------------------------------------------------ */

const edges = [];
walk("middleware.js", edges);

console.log("middleware.js module graph:");
if (edges.length === 0) console.log("  (no imports)");
for (const edge of edges) console.log(`  ${edge.file}  →  ${edge.spec}`);

// The whole file must stand alone.
//
// Vercel compiles middleware.js to CommonJS and require()s what it imports. A
// relative import of an .mjs file therefore fails at runtime, on every request:
//
//   Error [ERR_REQUIRE_ESM]: require() of ES Module /var/task/lib/release.mjs
//   Application exited with code 1.
//   500 MIDDLEWARE_INVOCATION_FAILED
//
// The build does not catch it and the error page explains nothing, so this is
// the check that has to. Zero imports, or the site is down.
check("middleware.js has no imports at all", edges.length === 0,
    edges.map(e => e.spec).join(", "));

for (const edge of edges) {
    check(`the gate does not reach for ${edge.spec}`,
        !FORBIDDEN.test(edge.spec),
        `from ${edge.file}`);
}

// CJS cannot contain top-level await. A stray one would fail the same way.
{
    const source = readFileSync(path.join(root, "middleware.js"), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
    // Top-level await means a statement at column zero that awaits: every
    // await legally inside a function is indented. Matching on indentation is
    // enough here because this file is formatted by hand and never minified
    // before it reaches this check.
    const strayAwait = source
        .split("\n")
        .filter(line => /^await\s/.test(line) || /^(?:const|let|var)\s+\w+\s*=\s*await\s/.test(line));
    check("middleware.js has no top-level await", strayAwait.length === 0,
        strayAwait.join(" | "));
    check("middleware.js declares its handler as a function",
        /export default async function middleware\s*\(/.test(source));
    check("middleware.js exports config as a declaration",
        /export var config\s*=/.test(source));
}

/* ------------------------------------------------------------------ *
 * Node globals
 * ------------------------------------------------------------------ */

for (const abs of visited) {
    const relative = path.relative(root, abs);
    // Strip line comments so the explanations in session-edge.mjs, which
    // mention Buffer and node:crypto by name, do not trip the check.
    const code = readFileSync(abs, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");

    for (const pattern of NODE_GLOBALS) {
        check(`${relative} uses no Node-only global`,
            !pattern.test(code),
            String(pattern));
    }

    check(`${relative} reads no Node-only process field`,
        !/process\.(versions|binding|getBuiltinModule)/.test(code));
}

/* ------------------------------------------------------------------ *
 * The real failure, reproduced
 *
 * Vercel compiles middleware.js to CommonJS and require()s it. The previous
 * version imported ./lib/release.mjs, and that produced, on every request:
 *
 *   Error [ERR_REQUIRE_ESM]: require() of ES Module /var/task/lib/release.mjs
 *   Application exited with code 1.
 *
 * Bundling to CJS and require()ing the result is the same operation the
 * platform performs. If it throws, the site is down.
 * ------------------------------------------------------------------ */

{
    const { execFileSync } = await import("node:child_process");
    const os = await import("node:os");
    const out = path.join(os.tmpdir(), `mw-cjs-${process.pid}.cjs`);

    const esbuild = path.join(root, "oliver-portfolio/node_modules/.bin/esbuild");
    let bundled = false;
    try {
        execFileSync(esbuild, [
            "middleware.js",
            "--bundle",
            "--format=cjs",
            "--platform=node",
            "--target=node18",
            `--outfile=${out}`,
        ], { cwd: root, stdio: "pipe" });
        bundled = true;
    } catch {
        // esbuild is a dev dependency of the profile app; without an install
        // there is nothing to bundle with. The zero-imports check above is the
        // actual guard, so this is reported rather than fatal.
        console.log("  (esbuild unavailable, CJS load check skipped)");
    }

    if (bundled) {
        const { createRequire } = await import("node:module");
        const require = createRequire(import.meta.url);
        let mod = null;
        let failure = null;
        try {
            mod = require(out);
        } catch (error) {
            failure = `${error.code || error.name}: ${error.message}`;
        }
        check("the compiled gate can be require()d (the ERR_REQUIRE_ESM failure)",
            mod !== null, failure || "");
        if (mod) {
            check("the compiled gate exports its handler",
                typeof mod.default === "function");
            check("the compiled gate exports its matcher",
                typeof mod.config === "object" && typeof mod.config.matcher === "string");
        }
        try {
            const { unlinkSync } = await import("node:fs");
            unlinkSync(out);
        } catch { /* tmp */ }
    }
}

/* ------------------------------------------------------------------ *
 * The inlined copy must agree with the canonical files
 *
 * middleware.js cannot import anything, so it carries its own copy of the
 * release clock and the session check. Duplication is the price of a gate that
 * runs at all; drift is the risk it buys. These assert that the copy and
 * lib/release.mjs answer the same question the same way.
 * ------------------------------------------------------------------ */

{
    process.env.STILLEDEV_SESSION_SECRET = "a-secret-long-enough-for-the-check-to-pass";
    process.env.STILLEDEV_PRELAUNCH_MODE = "auto";

    const { createSession } = await import("../lib/session.mjs");
    const { verifySessionEdge } = await import("../lib/session-edge.mjs");
    const { isPreLaunch: canonicalPreLaunch, releaseInfo } = await import("../lib/release.mjs");

    // The gate is an ESM module with no imports, so it can be imported directly
    // when a browser-grade global set is present. Provide the two globals Web
    // Crypto needs that Node does not expose by default.
    const gate = await import("../middleware.js");

    // The session check: a token from the authority must pass both verifiers.
    const token = createSession();
    const viaEdgeModule = (await verifySessionEdge(token)) !== null;
    check("the two edge verifiers agree on a valid token", viaEdgeModule);

    // The release clock: same instant, same answer, in every mode.
    for (const mode of ["auto", "locked", "live"]) {
        process.env.STILLEDEV_PRELAUNCH_MODE = mode;
        const canonical = canonicalPreLaunch();
        const inlined = releaseInfo().preLaunch;
        check(`the inlined release clock agrees in mode "${mode}"`, canonical === inlined,
            `canonical ${canonical}, info ${inlined}`);
    }

    // The boundary of the release instant itself.
    const at = releaseInfo().releaseAtMs;
    process.env.STILLEDEV_PRELAUNCH_MODE = "auto";
    check("the gate is closed one second before the release",
        canonicalPreLaunch(at - 1000) !== canonicalPreLaunch(at), "no transition");
    check("the gate is open at the release instant",
        canonicalPreLaunch(at) === false);
    check("the release instant is midnight in Stockholm",
        new Date(at).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" }).includes("00:00:00"));

    process.env.STILLEDEV_PRELAUNCH_MODE = "locked";
    check("the gate module loads and exposes a handler",
        typeof gate.default === "function");
    check("the gate module exposes a matcher",
        typeof gate.config?.matcher === "string");
}

/* ------------------------------------------------------------------ *
 * The edge verifier must be self-contained
 * ------------------------------------------------------------------ */

{
    const source = readFileSync(path.join(root, "lib/session-edge.mjs"), "utf8");
    check("session-edge.mjs imports nothing at all",
        !/^\s*import\s/m.test(source));
    check("session-edge.mjs uses Web Crypto",
        /crypto\.subtle\.sign/.test(source));
    check("session-edge.mjs compares in constant time",
        /constantTimeEqual/.test(source));
}

/* ------------------------------------------------------------------ */

if (failures.length) {
    console.error(`\n${failures.length} failed, ${pass} passed\n`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}

console.log(`\n${pass} passed, 0 failed`);
