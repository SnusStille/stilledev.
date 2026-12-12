// © 2026 Stilledev. All rights reserved.
//
// Turning a page view into a row, and rows into a report.
//
// Two jobs, and they are in one file because they have to agree with each
// other. The write side decides what is stored; the read side decides what the
// panel can say. If the write side keeps a source as "www.instagram.com" and
// the read side groups by "instagram", the panel silently shows "direct" for
// every visitor and nobody notices, because an empty chart looks like a quiet
// day rather than a bug.
//
// What is stored, and what is deliberately not:
//
//   stored      the day (UTC), the path, the source channel, and a salted hash
//               of the visitor's IP that changes every day
//   not stored  the IP address, the user agent, the exact time, the query
//               string, the full referrer URL
//
// The IP is hashed with the day in the input, so yesterday's hash and today's
// cannot be joined: a visitor is countable within a day and not trackable
// across one. The salt is the session secret, which is already deployed and
// already private, so nothing new has to be configured for this to work.
//
// The referrer is reduced to a channel rather than kept whole. A full URL can
// carry a search query, and a search query is somebody's words. A chart that
// says "instagram 41" answers the question the owner asked; a table of URLs
// that ends in a php session id answers a question nobody asked and keeps data
// nobody wanted kept.

import { createHash } from "node:crypto";

/**
 * The sites we recognise, and the name the panel shows for each.
 *
 * Ordered: the first match wins, so a more specific host must come before a
 * more general one. "lm.instagram.com" has to be tested before "instagram.com"
 * only if they mean different things — here they do not, so one entry
 * suffices.
 */
const SOURCES = [
    { match: /(^|\.)instagram\.com$/i, name: "instagram" },
    { match: /(^|\.)l\.instagram\.com$/i, name: "instagram" },
    { match: /(^|\.)linkedin\.com$/i, name: "linkedin" },
    { match: /(^|\.)lnkd\.in$/i, name: "linkedin" },
    { match: /(^|\.)facebook\.com$/i, name: "facebook" },
    { match: /(^|\.)fb\.me$/i, name: "facebook" },
    { match: /(^|\.)tiktok\.com$/i, name: "tiktok" },
    { match: /(^|\.)x\.com$/i, name: "x" },
    { match: /(^|\.)twitter\.com$/i, name: "x" },
    { match: /(^|\.)bsky\.app$/i, name: "bluesky" },
    { match: /(^|\.)github\.com$/i, name: "github" },
    { match: /(^|\.)notion\.(so|site)$/i, name: "notion" },
    { match: /(^|\.)dribbble\.com$/i, name: "dribbble" },
    { match: /(^|\.)behance\.net$/i, name: "behance" },
    { match: /(^|\.)youtube\.com$/i, name: "youtube" },
    { match: /(^|\.)google\.[a-z.]+$/i, name: "google" },
    { match: /(^|\.)bing\.com$/i, name: "bing" },
    { match: /(^|\.)duckduckgo\.com$/i, name: "duckduckgo" },
    { match: /(^|\.)stilledev\.se$/i, name: "internal" },
];

/**
 * The channel a referrer belongs to.
 *
 * An empty or unparseable referrer is "direct" — which is the honest reading:
 * the browser sent nothing, and most of the time that means the address was
 * typed, bookmarked, or arrived from an app that strips referrers (every
 * native Instagram browser does this, so a large share of Instagram traffic
 * arrives looking direct; the panel says so rather than pretending otherwise).
 */
export function channel(referrer) {
    if (typeof referrer !== "string" || !referrer) return "direct";
    let host;
    try {
        host = new URL(referrer).hostname;
    } catch {
        return "direct";
    }
    if (!host) return "direct";
    for (const entry of SOURCES) {
        if (entry.match.test(host)) return entry.name;
    }
    return "other";
}

/**
 * A stable-per-day, unguessable-per-visitor identifier.
 *
 * Salted with the session secret and the day, so:
 *   - the same visitor gets the same value twice in one day (so "unique" is
 *     countable),
 *   - the same visitor gets a different value tomorrow (so a visitor cannot be
 *     followed across days),
 *   - the value cannot be reversed to an address without the secret, which
 *     never leaves the server.
 *
 * Returns null when there is no address to hash, which is the case for a
 * request the platform did not describe. A null visitor is simply not counted
 * as unique; it is still counted as a view.
 */
export function visitorKey(ip, day) {
    if (!ip) return null;
    const salt = process.env.STILLEDEV_SESSION_SECRET || "stilledev";
    return createHash("sha256")
        .update(`${salt}\u0000${day}\u0000${ip}`)
        .digest("hex")
        .slice(0, 32);
}

/**
 * The path to store, from whatever the browser sent.
 *
 * Query strings are dropped, fragments are already gone, and the result is
 * capped: this is a key in a group-by, not a document.
 */
export function cleanPath(value) {
    let path = typeof value === "string" ? value : "/";
    const cut = path.search(/[?#]/);
    if (cut !== -1) path = path.slice(0, cut);
    if (!path.startsWith("/")) path = "/" + path;
    // Collapse the noise a crawler or a scanner produces. Two segments is
    // enough to distinguish /legal/privacy from /legal/terms without storing a
    // unique row per probing URL.
    const segments = path.split("/").filter(Boolean).slice(0, 2);
    path = "/" + segments.join("/");
    return path.slice(0, 120) || "/";
}

/**
 * Today, in UTC, as YYYY-MM-DD.
 *
 * One definition, used by both the write path and the read path, because a row
 * written with the server's local day and grouped by the UTC day shows up in
 * the wrong column — usually yesterday's, usually only near midnight, usually
 * discovered much later.
 */
export function today(now = new Date()) {
    return now.toISOString().slice(0, 10);
}

/**
 * A day-by-day report from raw rows.
 *
 * Rows are grouped here rather than in SQL because PostgREST's aggregate
 * surface is limited and the volume is a studio's traffic, not a fleet's. It
 * also keeps the endpoint honest: what the panel shows is computed from the
 * same rows the panel received, so the numbers cannot disagree with the table.
 *
 * Shape:
 *   days    [{ day, views, visitors }]           newest first
 *   sources [{ source, views, share }]           most views first
 *   paths   [{ path, views }]                    most views first
 *   totals  { views, visitors, days, perDay }
 */
export function report(rows, { days = 30 } = {}) {
    // Only rows that can be placed on a day are counted at all. A row with no
    // day is a row this function cannot describe, and counting it in the total
    // while leaving it out of every bucket is how a chart ends up disagreeing
    // with its own headline — 41 views over a column that adds to 38.
    const list = (Array.isArray(rows) ? rows : []).filter(
        row => row && typeof row.day === "string" && row.day.length >= 10,
    );

    const byDay = new Map();
    const bySource = new Map();
    const byPath = new Map();
    const visitors = new Set();

    for (const row of list) {
        if (!row) continue;
        const day = typeof row.day === "string" ? row.day.slice(0, 10) : null;
        if (!day) continue;

        if (!byDay.has(day)) byDay.set(day, { day, views: 0, visitors: new Set() });
        const bucket = byDay.get(day);
        bucket.views += 1;
        if (row.visitor) {
            bucket.visitors.add(row.visitor);
            visitors.add(`${day}:${row.visitor}`);
        }

        const source = row.source || "direct";
        bySource.set(source, (bySource.get(source) || 0) + 1);

        const path = row.path || "/";
        byPath.set(path, (byPath.get(path) || 0) + 1);
    }

    const dayRows = [...byDay.values()]
        .sort((a, b) => (a.day < b.day ? 1 : -1))
        .slice(0, days)
        .map(entry => ({
            day: entry.day,
            views: entry.views,
            visitors: entry.visitors.size,
        }));

    const totalViews = list.length;
    const sourceRows = [...bySource.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([source, views]) => ({
            source,
            views,
            share: totalViews ? Math.round((views / totalViews) * 100) : 0,
        }));

    const pathRows = [...byPath.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([path, views]) => ({ path, views }));

    const activeDays = byDay.size;

    return {
        days: dayRows,
        sources: sourceRows,
        paths: pathRows,
        totals: {
            views: totalViews,
            visitors: visitors.size,
            days: activeDays,
            perDay: activeDays ? Math.round(totalViews / activeDays) : 0,
        },
    };
}
