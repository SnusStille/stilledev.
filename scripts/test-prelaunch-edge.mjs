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
for (const edge of edges) console.log(`  ${edge.file}  →  ${edge.spec}`);

check("middleware.js has a module graph", edges.length > 0);
check("middleware.js does not import lib/session.mjs (node:crypto)",
    !edges.some(e => e.spec.endsWith("session.mjs")),
    "session.mjs pulls in node:crypto and node:util");

for (const edge of edges) {
    check(`the gate does not reach for ${edge.spec}`,
        !FORBIDDEN.test(edge.spec),
        `from ${edge.file}`);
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
