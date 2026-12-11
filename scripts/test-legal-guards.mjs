#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Tests that the build guards refuse to publish unfinished documents.
//
// Each case copies the registry to a temporary location, mutates it, runs the
// build against that copy, and asserts that the build exits non-zero with a
// message naming the problem. The real registry is restored afterwards.
//
// Run: node scripts/test-legal-guards.mjs

import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const registry = fileURLToPath(new URL("legal/published/registry.json", root));
const backup = registry + ".test-backup";
const original = readFileSync(registry, "utf8");

const base = JSON.parse(original);

const cases = [
    {
        name: "a published document without an effective date is refused",
        mutate: data => { data.terms.status = "published"; data.terms.version = "1.0"; data.terms.effectiveDate = null; },
        expect: /published documents need a valid effectiveDate/,
    },
    {
        name: "a published document below version 1.0 is refused",
        mutate: data => { data.terms.status = "published"; data.terms.version = "0.9"; data.terms.effectiveDate = "2026-12-11"; },
        expect: /need a version of at least 1\.0/,
    },
    {
        name: "a draft carrying an effective date is refused",
        mutate: data => { data.privacy.status = "draft"; data.privacy.effectiveDate = "2026-12-11"; },
        expect: /must have effectiveDate null/,
    },
    {
        name: "an unknown lifecycle status is refused",
        mutate: data => { data.cookies.status = "live"; },
        expect: /unknown status "live"/,
    },
    {
        name: "a malformed version is refused",
        mutate: data => { data.ai.version = "v1"; },
        expect: /must look like 0\.1/,
    },
    {
        name: "an invalid review date is refused",
        mutate: data => { data.refunds.reviewDate = "2026-02-31"; },
        expect: /reviewDate must be a valid ISO date/,
    },
];

let passed = 0;
let failed = 0;

copyFileSync(registry, backup);
try {
    for (const testCase of cases) {
        const data = JSON.parse(JSON.stringify(base));
        testCase.mutate(data);
        writeFileSync(registry, JSON.stringify(data, null, 2) + "\n");
        let output = "";
        let status = 0;
        try {
            output = execFileSync("node", [fileURLToPath(new URL("scripts/build-legal.mjs", root))], {
                encoding: "utf8", stdio: "pipe", cwd: fileURLToPath(root),
            });
        } catch (error) {
            status = error.status ?? 1;
            output = String(error.stdout ?? "") + String(error.stderr ?? "");
        }
        const ok = status !== 0 && testCase.expect.test(output);
        if (ok) { passed++; console.log("  ✓ " + testCase.name); }
        else {
            failed++;
            console.log("  ✗ " + testCase.name);
            console.log("    exit " + status + ", expected a failure matching " + testCase.expect);
        }
    }

    // The unmodified registry must still build.
    writeFileSync(registry, original);
    try {
        execFileSync("node", [fileURLToPath(new URL("scripts/build-legal.mjs", root))], { encoding: "utf8", stdio: "pipe", cwd: fileURLToPath(root) });
        passed++;
        console.log("  ✓ the real registry still builds");
    } catch (error) {
        failed++;
        console.log("  ✗ the real registry should build but did not");
        console.log(String(error.stderr ?? "").split("\n").slice(0, 6).join("\n"));
    }
} finally {
    writeFileSync(registry, original);
    rmSync(backup, { force: true });
}

// The exports must be reproducible. A wall-clock timestamp inside the PDF or
// the DOCX means two builds of identical content differ byte for byte, which
// defeats the content hash the release directory is named after: the same
// content gets a new artefact, and the binaries churn in git on every build.
{
    const files = [];
    const walk = directory => {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
            const full = join(directory, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (/\.(pdf|docx)$/.test(entry.name)) files.push(full);
        }
    };
    walk(fileURLToPath(new URL("legal/releases", root)));
    const digest = file => createHash("sha256").update(readFileSync(file)).digest("hex");

    if (!files.length) {
        failed++;
        console.log("  \u2717 reproducible exports (no exports found to compare)");
    } else {
        const before = new Map(files.map(file => [file, digest(file)]));
        execFileSync("node", [fileURLToPath(new URL("scripts/build-legal.mjs", root))], {
            encoding: "utf8", stdio: "pipe", cwd: fileURLToPath(root),
        });
        const changed = files.filter(file => digest(file) !== before.get(file));
        if (changed.length) {
            failed++;
            console.log(`  \u2717 rebuilding changed ${changed.length} of ${files.length} exports`);
            console.log("    " + changed.slice(0, 3).map(file => file.split("/").slice(-3).join("/")).join(", "));
        } else {
            passed++;
            console.log(`  \u2713 rebuilding produces byte-identical exports (${files.length} files)`);
        }
    }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
