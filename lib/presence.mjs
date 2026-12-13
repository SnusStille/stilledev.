// © 2026 Stilledev. All rights reserved.
//
// Who is on the site right now, and how quickly messages get answered.
//
// The visit table answers "how many came today", but it has no clock: one row
// per page view, no timestamp. That is the right shape for a chart and the
// wrong shape for the question the owner asks while looking at the panel — is
// anybody here at this moment. This module keeps a separate, tiny presence
// table: one row per browser tab, refreshed while the tab is open.
//
// What is stored:
//
//   visitor       a random id made by the tab, kept in sessionStorage
//   last_seen     the last heartbeat, which is the only thing a count needs
//   path          the page the tab is on, for "what are they reading"
//   source        the channel that brought the tab, derived like a visit
//   staff         true for the owner, a devmode session, or the admin panel
//   signed_off_at the moment the tab was shut down on purpose — the owner's
//                 own word for "I am done", written by the panel as it
//                 closes. A heartbeat clears it again: coming back is
//                 presence, not history.
//
// What is not stored: an IP address, a name, a user agent, a cross-site id, or
// anything that survives closing the tab. A guest row older than five minutes
// is deleted; staff rows are kept, because the signed-off one is the only
// record of when the owner was last active, and that is a fact the site
// promises to print.
//
// "Stille is online" is the admin panel, and nothing else. The panel is the
// desk: opening it is the honest signal that someone is there, shutting it is
// the honest signal that they left — and this module takes both literally.
// Heartbeats from the owner's other tabs are still marked staff (the visitor
// counter must not count the owner as a guest), but they are not the desk and
// they do not move the public dot. A signed-off row reads offline at once,
// not five minutes later: a presence that stays green after the panel closed
// is a presence that lies.
//
// Status is computed, never written. Online is a heartbeat inside a minute,
// away is inside five, anything older is offline — unless the tab signed off,
// which is offline from the second it happened. That keeps the public dot and
// the panel's lamp reading from the same clock instead of two guesses.
//
// Reply time is measured, not promised: a message row is answered when the
// owner marks it answered in the panel, and the average is the mean of those
// intervals. With no answered messages yet there is no number to print, and
// the caller shows a sentence instead of inventing one.

import { db, isConfigured } from "./supabase.mjs";

export const WINDOW = {
    onlineMs: 60 * 1000,
    idleMs: 5 * 60 * 1000,
};

/** Where the desk beats. Only these rows are the "Stille is online" signal. */
export const STAFF_PATH = "/admin";

/**
 * The signed_off_at column arrived after the table did, and the table lives
 * in a database this project can only reach through PostgREST — the migration
 * in supabase/presence.sql runs by hand, once. Until it has, the missing
 * column must degrade to the honest older behaviour (a five-minute fade
 * instead of an instant sign-off), never to a failed heartbeat: the column is
 * a refinement, and presence is the feature.
 */
let signoffSupported = true;

function missingSignoffColumn(error) {
    return /signed_off_at|PGRST204|42703/i.test(String(error?.message || ""));
}

/** True when the failure is "the table has not been created yet". */
export function missingTable(error) {
    return error?.status === 404
        || /PGRST205|does not exist|schema cache/i.test(String(error?.message || ""));
}

/** online / idle / offline / unknown, from one timestamp and one clock. */
export function stateAt(value, now = Date.now()) {
    const seen = value ? new Date(value).getTime() : NaN;
    if (!Number.isFinite(seen)) return "unknown";
    const age = Math.max(0, now - seen);
    if (age <= WINDOW.onlineMs) return "online";
    if (age <= WINDOW.idleMs) return "idle";
    return "offline";
}

/**
 * The desk's state from its rows, whichever tab wrote them.
 *
 * Every open admin tab is a row; a tab that closed on purpose carries
 * signed_off_at, and one that was killed simply stops beating. The rules,
 * applied per row and merged with the strongest winning:
 *
 *   a row that signed off is offline at once — its last active moment is the
 *   sign-off, not the heartbeat before it;
 *   a row still beating is online, away or offline by its age alone.
 *
 * Two tabs must not lie about each other: one signing off while the other is
 * still open leaves the desk online, because it is.
 */
export function staffStateFrom(rows, now = Date.now()) {
    const list = (Array.isArray(rows) ? rows : []).filter(Boolean);
    const rank = { unknown: 0, offline: 1, idle: 2, online: 3 };
    let best = "unknown";
    let lastActive = 0;

    for (const row of list) {
        const seen = new Date(row.last_seen || "").getTime();
        const off = row.signed_off_at ? new Date(row.signed_off_at).getTime() : NaN;
        const signedOff = Number.isFinite(off) && (!Number.isFinite(seen) || off >= seen);
        const active = signedOff ? off : seen;
        if (Number.isFinite(active) && active > lastActive) lastActive = active;
        const state = signedOff ? "offline" : stateAt(row.last_seen, now);
        if (rank[state] > rank[best]) best = state;
    }

    return {
        state: best,
        lastSeen: lastActive ? new Date(lastActive).toISOString() : null,
    };
}

/**
 * One heartbeat. Upsert on the visitor id so a tab that stays open is one row,
 * not one row per twenty seconds.
 *
 * The cleanup is deliberately occasional rather than on every beat: a DELETE
 * for every visitor every twenty seconds is more database work than the count
 * is worth, and a row six minutes old is invisible to every query anyway. Two
 * percent of beats is enough to keep the table from growing without a cron.
 * Staff rows are not in that sweep: the signed-off one is the desk's memory,
 * and it is swept on its own much slower clock.
 */
export async function heartbeat({ visitor, path, source, staff = false }) {
    if (!isConfigured() || !visitor) return false;
    const now = new Date().toISOString();
    const row = {
        visitor: String(visitor).slice(0, 80),
        last_seen: now,
        path: String(path || "/").slice(0, 200),
        source: String(source || "direct").slice(0, 40),
        staff: Boolean(staff),
    };
    // A heartbeat is presence: whatever the tab said when it left is over.
    if (signoffSupported) row.signed_off_at = null;

    try {
        await db.upsert("presence", row, { onConflict: "visitor" });
    } catch (error) {
        if (!missingSignoffColumn(error)) throw error;
        signoffSupported = false;
        delete row.signed_off_at;
        await db.upsert("presence", row, { onConflict: "visitor" });
    }

    if (Math.random() < 0.02) {
        const stale = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        const ancient = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        db.remove("presence", `?last_seen=lt.${encodeURIComponent(stale)}&staff=eq.false`).catch(function () {
            /* cleanup is a courtesy, never a reason to fail a heartbeat */
        });
        db.remove("presence", `?last_seen=lt.${encodeURIComponent(ancient)}&staff=eq.true`).catch(function () {
            /* as above */
        });
    }
    return true;
}

/**
 * The owner shut the panel: the desk is empty from this moment.
 *
 * Only a staff row can carry the sign-off — a visitor who posts `offline` by
 * hand gets exactly nothing — and only the newest marker is kept, so the
 * table says "last active then" instead of listing every evening the panel
 * has ever been closed.
 */
export async function signoff({ visitor }) {
    if (!isConfigured() || !visitor) return false;
    const id = String(visitor).slice(0, 80);
    const now = new Date().toISOString();
    try {
        await db.patch("presence", `?visitor=eq.${encodeURIComponent(id)}&staff=eq.true`, {
            signed_off_at: now,
        });
    } catch (error) {
        if (!missingSignoffColumn(error)) throw error;
        // Without the column there is nothing honest to write. The row stops
        // beating and ages out of "online" on its own, five minutes later.
        signoffSupported = false;
        return false;
    }
    db.remove(
        "presence",
        `?staff=eq.true&signed_off_at=not.is.null&visitor=neq.${encodeURIComponent(id)}`,
    ).catch(function () { /* one marker is a nicety, not a reason to fail */ });
    return true;
}

/**
 * The desk's rows, with the sign-off column if the table has it.
 *
 * The fallback is not paranoia: the migration runs by hand, and the difference
 * between "no column yet" and "presence is broken" is the difference between
 * a five-minute fade and a dot that never lights again.
 */
async function deskRows() {
    const query = (columns) =>
        `?select=${columns}&staff=eq.true&path=eq.${encodeURIComponent(STAFF_PATH)}` +
        `&order=last_seen.desc&limit=8`;
    try {
        return {
            rows: await db.select("presence", query("last_seen,signed_off_at")),
            signoff: true,
            available: true,
        };
    } catch (error) {
        if (missingSignoffColumn(error)) {
            signoffSupported = false;
            try {
                return {
                    rows: await db.select("presence", query("last_seen")),
                    signoff: false,
                    available: true,
                };
            } catch (retry) {
                if (missingTable(retry)) return { rows: [], signoff: false, available: false };
                throw retry;
            }
        }
        if (missingTable(error)) return { rows: [], signoff: false, available: false };
        throw error;
    }
}

/**
 * The live picture. `available: false` means the presence table is missing —
 * a state the panel can explain and the public dot can stay quiet about,
 * which is better than reporting zero people as if it were a fact.
 */
export async function snapshot() {
    if (!isConfigured()) {
        return {
            available: false,
            supabase: "missing",
            online: 0,
            idle: 0,
            paths: [],
            staff: { state: "unknown", lastSeen: null },
            reply: replyStats([]),
        };
    }

    const now = Date.now();
    const sinceIdle = new Date(now - WINDOW.idleMs).toISOString();
    const sinceOnline = new Date(now - WINDOW.onlineMs).toISOString();

    let rows;
    let desk;
    try {
        [rows, desk] = await Promise.all([
            db.select(
                "presence",
                `?select=visitor,last_seen,path,staff&last_seen=gte.${encodeURIComponent(sinceIdle)}&order=last_seen.desc&limit=1000`,
            ),
            deskRows(),
        ]);
    } catch (error) {
        return {
            available: false,
            supabase: missingTable(error) ? "presence_missing" : "error",
            online: 0,
            idle: 0,
            paths: [],
            staff: { state: "unknown", lastSeen: null },
            reply: await replyAverage().catch(function () { return replyStats([]); }),
        };
    }

    const list = Array.isArray(rows) ? rows : [];
    const staff = { ...staffStateFrom(desk.rows, now), signoff: desk.signoff };
    let reply = replyStats([]);

    try {
        reply = await replyAverage();
    } catch (error) {
        if (!missingTable(error)) throw error;
    }

    const guests = list.filter(function (row) { return !row.staff; });
    const paths = new Map();
    guests.forEach(function (row) {
        const path = String(row.path || "/");
        paths.set(path, (paths.get(path) || 0) + 1);
    });

    return {
        available: true,
        supabase: "ok",
        online: guests.filter(function (row) {
            return new Date(row.last_seen).getTime() >= new Date(sinceOnline).getTime();
        }).length,
        idle: guests.filter(function (row) {
            return new Date(row.last_seen).getTime() < new Date(sinceOnline).getTime();
        }).length,
        paths: [...paths.entries()]
            .map(function (entry) { return { path: entry[0], count: entry[1] }; })
            .sort(function (a, b) { return b.count - a.count; })
            .slice(0, 6),
        staff,
        reply,
    };
}

/** Average and count from answered message rows, newest first. */
export function replyStats(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const minutes = [];
    let pending = 0;
    list.forEach(function (row) {
        if (!row.answered_at) { pending += 1; return; }
        const start = new Date(row.created_at).getTime();
        const end = new Date(row.answered_at).getTime();
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return;
        minutes.push((end - start) / 60000);
    });
    const average = minutes.length
        ? Math.round(minutes.reduce(function (sum, value) { return sum + value; }, 0) / minutes.length)
        : null;
    return { averageMinutes: average, answered: minutes.length, pending };
}

async function replyAverage() {
    const rows = await db.select(
        "messages",
        "?select=created_at,answered_at&answered_at=not.is.null&order=answered_at.desc&limit=30",
    );
    return replyStats(rows);
}

/**
 * The public half. Never returns the visitor list, the paths or the staff
 * rows: a visitor's page gets the desk's state, the moment it was last
 * active, and the reply average — three facts and nothing that identifies
 * anybody.
 */
export async function publicPresence() {
    const empty = { state: "unknown", lastSeen: null, available: false, signoff: false, replyMinutes: null, answered: 0 };
    if (!isConfigured()) return empty;

    /* Deliberately not snapshot(): a visitor's page polls this every thirty
     * seconds, and it has no business reading every open tab to learn one
     * person's last heartbeat. The desk's own rows and one average, both
     * indexed. */
    let desk;
    try {
        desk = await deskRows();
    } catch {
        return empty;
    }
    const staff = staffStateFrom(desk.rows);

    let reply = replyStats([]);
    try {
        reply = await replyAverage();
    } catch (error) {
        if (!missingTable(error)) return empty;
    }

    return {
        state: staff.state,
        lastSeen: staff.lastSeen,
        available: desk.available,
        signoff: desk.signoff,
        replyMinutes: reply.averageMinutes,
        answered: reply.answered,
        pending: reply.pending,
    };
}
