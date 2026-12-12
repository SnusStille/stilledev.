// © 2026 Stilledev. All rights reserved.
//
// The one place that decides whether the site is in pre-launch mode.
//
// Every surface — the edge middleware, the login API, the client gate — reads
// its answer from here rather than comparing dates itself. There is exactly one
// timestamp and exactly one mode switch, so the site can never be half locked
// and half open.
//
// Server only. Nothing in this file may be imported by anything that ships to
// a browser: it reads process.env and it is where the release decision lives.

/** The official release, Stilledev, 01-01-27. ISO with the Swedish offset. */
const DEFAULT_RELEASE_AT = "2027-01-01T00:00:00+01:00";

/**
 * Current mode.
 *
 *   auto   — locked until the release timestamp, open afterwards, then never
 *            checked again. This is the only mode that should be set in
 *            production.
 *   locked — force pre-launch restrictions on, whatever the clock says.
 *   live   — force the complete public site on.
 */
const MODES = new Set(["auto", "locked", "live"]);

function releaseAt() {
    const raw = process.env.STILLEDEV_RELEASE_AT || DEFAULT_RELEASE_AT;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
        // A malformed date must not silently open the site, and it must not
        // silently brick it either. Falling back to the documented release is
        // the only answer that is wrong in neither direction.
        console.warn("[release] STILLEDEV_RELEASE_AT is not a valid date, using the default");
        return new Date(DEFAULT_RELEASE_AT);
    }
    return parsed;
}

function mode() {
    const raw = (process.env.STILLEDEV_PRELAUNCH_MODE || "auto").trim().toLowerCase();
    if (!MODES.has(raw)) {
        console.warn(`[release] unknown STILLEDEV_PRELAUNCH_MODE "${raw}", treating as auto`);
        return "auto";
    }
    return raw;
}

/**
 * The authoritative answer. Used by the middleware on every request that
 * matters, so a visitor cannot influence it from the client.
 */
export function isPreLaunch(now = Date.now()) {
    const current = mode();
    if (current === "live") return false;
    if (current === "locked") return true;
    return now < releaseAt().getTime();
}

/** Everything the client is allowed to know. Safe to serialise into a cookie. */
export function releaseInfo() {
    const at = releaseAt();
    return {
        releaseAt: at.toISOString(),
        // The epoch the countdown counts down to. Milliseconds, so the client
        // never has to parse a date string and never drifts by timezone.
        releaseAtMs: at.getTime(),
        preLaunch: isPreLaunch(),
        mode: mode(),
    };
}

export const RELEASE_AT_ISO = DEFAULT_RELEASE_AT;

/** Cookie names, kept together so the middleware and the API cannot disagree. */
/**
 * The site_config rows as a map, or null when there is nothing to read.
 * A missing table and a failed read both mean the same thing here: the
 * deploy's environment decides, which is the answer before this existed.
 */
export function rowsToOverride(rows) {
    if (!Array.isArray(rows)) return null;
    const map = {};
    for (const row of rows) {
        if (row && row.key) map[String(row.key)] = String(row.value == null ? "" : row.value);
    }
    return map;
}

/**
 * The release as the site is actually running it: the deploy's values
 * unless the panel has overridden them. `override` is the map from
 * rowsToOverride, or null.
 *
 * The override's releaseAt text is kept as it was written — offset and all
 * — because the standing clock reads the date straight out of that string,
 * and re-rendering it through the epoch would show the previous day to
 * anybody whose timezone disagrees with the release's own.
 */
export function effectiveRelease(override) {
    const info = releaseInfo();
    const mode = String((override && override.mode) || "").trim().toLowerCase();
    const at = String((override && override.release_at) || "").trim();
    const finalMode = ["auto", "locked", "live"].includes(mode) ? mode : info.mode;

    // The TEXT matters as much as the instant: the standing clock reads the
    // calendar date straight out of this string, and releaseInfo renders it
    // through toISOString — UTC — which is the previous day's date for a
    // midnight release when read as text. The configured string carries the
    // release's own offset, so it is passed through untouched; only a
    // pathological env value that this file parses differently falls back
    // to the normalised form, where at least text and instant agree.
    const configured = String(process.env.STILLEDEV_RELEASE_AT || "").trim() || DEFAULT_RELEASE_AT;
    let releaseAt = Date.parse(configured) === info.releaseAtMs ? configured : info.releaseAt;
    let releaseAtMs = info.releaseAtMs;
    if (at && !Number.isNaN(Date.parse(at))) {
        releaseAt = at;
        releaseAtMs = Date.parse(at);
    }
    const preLaunch =
        finalMode === "live" ? false :
        finalMode === "locked" ? true :
        releaseAtMs > Date.now();
    return {
        releaseAt,
        releaseAtMs,
        mode: finalMode,
        preLaunch,
        // A row exists only when it differs from the environment — the
        // panel deletes a value that matches — so this is "an override is
        // in force", not merely "the database answered".
        overridden: Boolean(override && (override.mode || override.release_at)),
    };
}

export const COOKIE = {
    session: "stilledev_dev",
    // Remembers that this browser chose the public preview. Signed alongside
    // the session so it cannot be forged into wider access.
    preview: "stilledev_preview",
    // Remembers that this browser asked to see the released site before it is
    // released. This is the one cookie that widens access, so it is also the
    // one that has to be tied to a session: a visitor cannot set it for
    // themselves, because the middleware reads it only when a valid session
    // cookie arrives with it.
    devmode: "stilledev_devmode",
};
