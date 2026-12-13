#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// The presence clock, checked without a database.
//
// "Stille is online" is the admin panel, and the owner asked for it to be
// honest: opening the panel is online, shutting it is offline — at once, not
// five minutes later — and the column says when he was last active. Three
// things carry that, and each is easy to break in a way the page would show
// and no reading would catch:
//
//   1. The sign-off. A row that signed off must read offline from that
//      second, even though its heartbeat is younger than the online window.
//      Without that rule the dot stays green after the panel closed.
//
//   2. Two tabs must not lie about each other. One signing off while the
//      other still beats leaves the desk online, because it is.
//
//   3. The migration runs by hand. Until the signed_off_at column exists the
//      presence must degrade to the five-minute fade, never to a dead dot:
//      the column is the refinement, the presence is the feature.
//
// Run: node scripts/test-presence.mjs

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const { stateAt, staffStateFrom, WINDOW } = await import("../lib/presence.mjs");

let pass = 0;
const failures = [];

function check(name, condition, detail) {
    if (condition) pass += 1;
    else failures.push(detail ? `${name} — ${detail}` : name);
}

const NOW = Date.parse("2026-12-13T17:00:00.000Z");
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();
const MIN = 60 * 1000;

/* ------------------------------------------------------------------ *
 * One row, one clock
 * ------------------------------------------------------------------ */

{
    check("a heartbeat inside a minute is online", stateAt(iso(30 * 1000), NOW) === "online");
    check("inside five minutes is away", stateAt(iso(2 * MIN), NOW) === "idle");
    check("anything older is offline", stateAt(iso(10 * MIN), NOW) === "offline");
    check("no timestamp is unknown, not offline", stateAt(null, NOW) === "unknown");
    check("the windows are the ones the copy promises",
        WINDOW.onlineMs === 60 * 1000 && WINDOW.idleMs === 5 * 60 * 1000);
}

/* ------------------------------------------------------------------ *
 * The desk: sign-off beats the heartbeat window
 * ------------------------------------------------------------------ */

{
    // THE rule the owner asked for: shutting the panel is offline at once.
    // The heartbeat is twenty seconds old — the online window would say
    // green — and the sign-off says the desk is empty.
    const closed = staffStateFrom([{ last_seen: iso(20 * 1000), signed_off_at: iso(2 * 1000) }], NOW);
    check("a fresh sign-off is offline at once, not in five minutes",
        closed.state === "offline", closed.state);
    check("and the moment it names is the sign-off, not the heartbeat",
        closed.lastSeen === iso(2 * 1000), String(closed.lastSeen));

    // The last active moment is what the column prints. After a crash there
    // is no sign-off: the heartbeat is the truth and it must survive.
    const crashed = staffStateFrom([{ last_seen: iso(3 * MIN) }], NOW);
    check("a tab that never signed off ages out of the state machine",
        crashed.state === "idle", crashed.state);
    check("and its last active is the last heartbeat",
        crashed.lastSeen === iso(3 * MIN), String(crashed.lastSeen));

    // Two tabs: one shut, one still beating. The desk is occupied.
    const mixed = staffStateFrom([
        { last_seen: iso(20 * 1000), signed_off_at: iso(2 * 1000) },
        { last_seen: iso(10 * 1000) },
    ], NOW);
    check("one tab signing off does not log the other out",
        mixed.state === "online", mixed.state);

    // The mirror: one tab idles away while the other signed off cleanly —
    // the strongest state wins, and "away" is stronger than "offline".
    const idleAndGone = staffStateFrom([
        { last_seen: iso(4 * MIN), signed_off_at: iso(1 * 1000) },
        { last_seen: iso(3 * MIN) },
    ], NOW);
    check("a signed-off tab cannot hide a tab that is merely away",
        idleAndGone.state === "idle", idleAndGone.state);

    const empty = staffStateFrom([], NOW);
    check("no rows at all is unknown, with nothing to say about activity",
        empty.state === "unknown" && empty.lastSeen === null);

    // A sign-off older than its own heartbeat is incoherent; the sign-off is
    // what the tab last did, so it wins and the moment is the sign-off.
    const late = staffStateFrom([{ last_seen: iso(10 * 1000), signed_off_at: iso(4 * 1000) }], NOW);
    check("the sign-off is the desk's last action", late.state === "offline" && late.lastSeen === iso(4 * 1000));
}

/* ------------------------------------------------------------------ *
 * The wiring, as source
 * ------------------------------------------------------------------ */

{
    const presence = read("lib/presence.mjs").replace(/\/\*[\s\S]*?\*\//g, "");
    const visit = read("api/visit.mjs").replace(/\/\*[\s\S]*?\*\//g, "");
    const admin = read("assets/js/stilledev-admin.js").replace(/\/\*[\s\S]*?\*\//g, "");
    const client = read("assets/js/stilledev-presence.js").replace(/\/\*[\s\S]*?\*\//g, "");
    const html = read("index.html");
    const sql = read("supabase/presence.sql");
    const css = read("assets/css/stilledev-contact-links.css");

    check("a heartbeat clears an earlier sign-off — coming back is presence",
        /row\.signed_off_at = null/.test(presence) && /delete row\.signed_off_at/.test(presence));
    check("the sign-off only touches staff rows — a visitor cannot sign anyone out",
        /staff=eq\.true/.test(presence) && /export async function signoff/.test(presence));
    check("the desk is the admin panel's rows and nothing else",
        /STAFF_PATH = "\/admin"/.test(presence) && /path=eq\./.test(presence));
    check("a missing column degrades to the fade, never to a dead presence",
        /missingSignoffColumn/.test(presence) && /signoffSupported = false/.test(presence),
        "the migration runs by hand, once");
    check("only the newest sign-off marker is kept",
        /signed_off_at=not\.is\.null&visitor=neq\./.test(presence));

    check("the visit endpoint takes the panel's sign-off",
        /body\.offline === true/.test(visit) && /await signoff\(/.test(visit));

    check("the panel signs off when the tab goes away",
        /window\.addEventListener\("pagehide", signOff\)/.test(admin));
    check("and it says so in the one request a browser delivers on the way out",
        /navigator\.sendBeacon\("\/api\/visit"/.test(admin));
    check("signing out of the panel signs off too",
        /function signout\(\) \{[\s\S]{0,200}?signOff\(\);/.test(admin));
    check("the panel's lamp names the last active moment when the desk is empty",
        /last active " \+ clockTime\(presence\.staff\.lastSeen\)/.test(admin));

    check("the column answers with the last active moment",
        /function formatLastActive/.test(client) &&
        /Last active just now/.test(client) &&
        /Last active today at /.test(client) &&
        /Last active yesterday at /.test(client));
    check("and shows it only while the dot is not green",
        /known && state !== "online" \? formatLastActive\(presence\.lastSeen\) : ""/.test(client));

    check("the page carries the line to draw it in",
        /data-presence-activity/.test(html) && /stilledev-presence\.js\?v=4/.test(html));
    check("the line is styled like the fact it is",
        /\.contact-presence-activity/.test(css) && /\.contact-presence-activity\[hidden\]/.test(css));
    check("the migration adds the sign-off column, idempotently",
        /add column if not exists signed_off_at timestamptz/.test(sql));
}

console.log(`\n${pass} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  FAIL  ${failure}`);
process.exit(failures.length === 0 ? 0 : 1);
