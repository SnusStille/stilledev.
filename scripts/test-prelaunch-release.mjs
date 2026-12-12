import { isPreLaunch, releaseInfo } from "../lib/release.mjs";

let pass = 0, fail = 0;
const check = (n, ok) => ok ? pass++ : (fail++, console.log("  ✗", n));

const RELEASE = new Date("2027-01-01T00:00:00+01:00").getTime();
const before = RELEASE - 1000;
const at = RELEASE;
const after = RELEASE + 1000;

// --- auto mode: the timestamp decides
process.env.STILLEDEV_PRELAUNCH_MODE = "auto";
check("locked one second before", isPreLaunch(before) === true);
check("locked at the release instant", isPreLaunch(at) === false);
check("open one second after", isPreLaunch(after) === false);

// --- manual locked: overrides the clock
process.env.STILLEDEV_PRELAUNCH_MODE = "locked";
check("locked mode locks after the release", isPreLaunch(after) === true);

// --- manual live: overrides the clock
process.env.STILLEDEV_PRELAUNCH_MODE = "live";
check("live mode opens before the release", isPreLaunch(before) === false);

// --- the default timestamp is the right one
process.env.STILLEDEV_PRELAUNCH_MODE = "auto";
delete process.env.STILLEDEV_RELEASE_AT;
const info = releaseInfo();
check("default release is 2027-01-01T00:00:00+01:00", new Date(info.releaseAtMs).toISOString() === "2026-12-31T23:00:00.000Z");
check("releaseAtMs is a number the client can count from", typeof info.releaseAtMs === "number");

// --- timezone correctness: the epoch must be 23:00 UTC, not 00:00 UTC
check("epoch is midnight Swedish time", new Date(info.releaseAtMs).getUTCHours() === 23);

// --- a bad date falls back instead of opening or bricking
process.env.STILLEDEV_RELEASE_AT = "not-a-date";
check("a malformed date still returns the default", releaseInfo().releaseAtMs === info.releaseAtMs);

// --- an unknown mode degrades to auto
process.env.STILLEDEV_PRELAUNCH_MODE = "banana";
process.env.STILLEDEV_RELEASE_AT = "2027-01-01T00:00:00+01:00";
check("an unknown mode behaves as auto", isPreLaunch(before) === true && isPreLaunch(after) === false);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
