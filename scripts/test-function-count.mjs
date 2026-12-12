// © 2026 Stilledev. All rights reserved.
//
// The Hobby plan allows twelve serverless functions per deployment.
//
// Going over it does not fail loudly at the place you would notice: the build
// says "No more than 12 Serverless Functions can be added to a Deployment on
// the Hobby plan", the deployment becomes Build Failed, and production keeps
// serving the *previous* deployment. So a change that breaks the limit looks
// exactly like a change that did nothing — the site still answers, still with
// the old behaviour, and the theory you were testing is never actually tested.
//
// That cost a full day. Every probe endpoint added to diagnose the admin panel
// pushed the count up, and once it passed twelve, each deployment silently
// measured the old code.
//
// Twelve is the ceiling and ten is the enforced limit. Ten handlers now
// fill it exactly — /api/config took the last spare slot — and one more
// fails here rather than growing into the wall by accident.
//
// Run: node scripts/test-function-count.mjs

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const CEILING = 12;
const LIMIT = 10;

let passed = 0;
let failed = 0;

function check(name, condition, note) {
    if (condition) { passed += 1; console.log(`  ok    ${name}`); }
    else { failed += 1; console.log(`  FAIL  ${name}${note ? ` — ${note}` : ""}`); }
}

function walk(dir) {
    let out = [];
    for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) out = out.concat(walk(full));
        else if (entry.endsWith(".mjs")) out.push(full.replace(/\\/g, "/"));
    }
    return out;
}

const handlers = walk("api").sort();
const count = handlers.length;

check(`the deployment stays under the Hobby function limit (${count} of ${CEILING})`,
    count <= LIMIT,
    count > CEILING
        ? `${count} functions — the build will fail and production will keep serving the old deployment`
        : `${count} functions — ${LIMIT} is the enforced limit, ${CEILING} is where the build breaks`);

// Every handler must exist for a reason, and the reason must be a route the
// site or the panel actually calls. A file added "just to see" is how the
// limit was reached.
const routes = [
    "/api/visit",
    "/api/auth/session",
    "/api/auth/login",
    "/api/admin/login",
    "/api/admin/data",
    "/api/admin/grant-dev",
    "/api/release",
    "/api/config",
    "/api/signup",
    "/api/conversation",
];

check("every handler maps to a route the site or the panel uses",
    count === routes.length,
    `${count} handlers, ${routes.length} known routes`);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
