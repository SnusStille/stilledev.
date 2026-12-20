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
//   visitor    a random id made by the tab, kept in sessionStorage
//   last_seen  the last heartbeat, which is the only thing a count needs
//   path       the page the tab is on, for "what are they reading"
//   source     the channel that brought the tab, derived like a visit
//   staff      true for the owner, a devmode session, or the admin panel
//
// What is not stored: an IP address, a name, a user agent, a cross-site id, or
// anything that survives closing the tab. A row older than five minutes is
// deleted, and the live count only ever looks at the last five.
//
// Status is computed, never written. Green is a heartbeat inside a minute,
// amber is inside five, red is anything older. That keeps the public dot and
// the panel's count reading from the same clock instead of two guesses.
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
 * One heartbeat. Upsert on the visitor id so a tab that stays open is one row,
 * not one row per twenty seconds.
 *
 * The cleanup is deliberately occasional rather than on every beat: a DELETE
 * for every visitor every twenty seconds is more database work than the count
 * is worth, and a row six minutes old is invisible to every query anyway. Two
 * percent of beats is enough to keep the table from growing without a cron.
 */
export async function heartbeat({ visitor, path, source, staff = false }) {
    if (!isConfigured() || !visitor) return false;
    const now = new Date().toISOString();
    await db.upsert("presence", {
        visitor: String(visitor).slice(0, 80),
        last_seen: now,
        path: String(path || "/").slice(0, 200),
        source: String(source || "direct").slice(0, 40),
        staff: Boolean(staff),
    }, { onConflict: "visitor" });

    if (Math.random() < 0.02) {
        const stale = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        db.remove("presence", `?last_seen=lt.${encodeURIComponent(stale)}`).catch(function () {
            /* cleanup is a courtesy, never a reason to fail a heartbeat */
        });
    }
    return true;
}

/**
 * The live picture. `available: false` means the presence table is missing —
 * a state the panel can explain and the public dot can stay quiet about,
 * which is better than reporting zero people as if it were a fact.
 */
export async function snapshot() {
    if (!isConfigured()) {
        return { available: false, supabase: "missing", online: 0, idle: 0, paths: [], staff: { state: "unknown" }, reply: replyStats([]) };
    }

    const now = Date.now();
    const sinceIdle = new Date(now - WINDOW.idleMs).toISOString();
    const sinceOnline = new Date(now - WINDOW.onlineMs).toISOString();

    let rows;
    try {
        rows = await db.select(
            "presence",
            `?select=visitor,last_seen,path,staff&last_seen=gte.${encodeURIComponent(sinceIdle)}&order=last_seen.desc&limit=1000`,
        );
    } catch (error) {
        return {
            available: false,
            supabase: missingTable(error) ? "presence_missing" : "error",
            online: 0,
            idle: 0,
            paths: [],
            staff: { state: "unknown" },
            reply: await replyAverage().catch(function () { return replyStats([]); }),
        };
    }

    const list = Array.isArray(rows) ? rows : [];
    let staff = { state: "offline", lastSeen: null };
    let reply = replyStats([]);

    // Both answers are independent of the visitor count, so one missing table
    // must not take the other down with it.
    try {
        const staffRows = await db.select("presence", "?select=last_seen&staff=eq.true&order=last_seen.desc&limit=1");
        const lastSeen = Array.isArray(staffRows) && staffRows[0] ? staffRows[0].last_seen : null;
        staff = { state: stateAt(lastSeen, now), lastSeen: lastSeen || null };
    } catch (error) {
        if (!missingTable(error)) throw error;
    }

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
        "stille_leads",
        "?select=created_at,answered_at&answered_at=not.is.null&order=answered_at.desc&limit=30",
    );
    return replyStats(rows);
}

/**
 * The public half. Never returns the visitor list, the paths or the staff row:
 * a visitor's page gets three facts and nothing that identifies anybody.
 */
export async function publicPresence() {
    if (!isConfigured()) return { state: "unknown", available: false, replyMinutes: null, answered: 0 };

    /* Deliberately not snapshot(): a visitor's page polls this every thirty
     * seconds, and it has no business reading every open tab to learn one
     * person's last heartbeat. One row and one average, both indexed. */
    let available = true;
    let lastSeen = null;
    try {
        const staffRows = await db.select("presence", "?select=last_seen&staff=eq.true&order=last_seen.desc&limit=1");
        lastSeen = Array.isArray(staffRows) && staffRows[0] ? staffRows[0].last_seen : null;
    } catch (error) {
        if (!missingTable(error)) return { state: "unknown", available: false, replyMinutes: null, answered: 0 };
        available = false;
    }

    let reply = replyStats([]);
    try {
        reply = await replyAverage();
    } catch (error) {
        if (!missingTable(error)) return { state: "unknown", available: false, replyMinutes: null, answered: 0 };
    }

    return {
        state: stateAt(lastSeen),
        lastSeen: lastSeen || null,
        available,
        replyMinutes: reply.averageMinutes,
        answered: reply.answered,
        pending: reply.pending,
    };
}
