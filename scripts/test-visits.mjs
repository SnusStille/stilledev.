#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// The visitor report, computed rather than described.
//
// Two things here are easy to get wrong in a way no reading catches:
//
//   1. The unique count. A visitor who loads three pages is one visitor, and
//      the only thing that makes that true is that the same IP hashes to the
//      same value inside one day. If the hash included the path or the
//      timestamp, "unique visitors" would silently equal "views" and the chart
//      would look plausible and be meaningless.
//
//   2. The reverse. The hash must NOT be stable across days, or the site would
//      be able to follow one person for a month — which is a thing that is easy
//      to add, hard to notice, and not something a studio site should do. Both
//      properties are asserted, because they pull against each other and one of
//      them passing tells you nothing about the other.
//
process.env.STILLEDEV_SESSION_SECRET = "s".repeat(40);
const { report, channel, visitorKey, cleanPath, today } = await import("../lib/visits.mjs");

let pass = 0, fail = 0;
const check = (l, c, d = "") => { if (c) { pass++; console.log(`  ok    ${l}`); } else { fail++; console.log(`  FAIL  ${l}${d ? " — " + d : ""}`); } };

// Kanaler
check("instagram blir instagram", channel("https://www.instagram.com/stille.oliver/") === "instagram");
check("l.instagram.com (länktrimmern) blir instagram", channel("https://l.instagram.com/?u=abc") === "instagram");
check("google.se blir google", channel("https://www.google.se/search?q=x") === "google");
check("tom referrer blir direct", channel("") === "direct");
check("skräp blir direct", channel("inte en url") === "direct");
check("okänd sajt blir other", channel("https://nagot-okant.example/") === "other");

// Besökare: samma dag = samma, olika dag = olika
const a1 = visitorKey("1.2.3.4", "2026-12-11");
const a2 = visitorKey("1.2.3.4", "2026-12-11");
const b = visitorKey("1.2.3.4", "2026-12-12");
check("samma IP samma dag ger samma hash", a1 === a2);
check("samma IP nästa dag ger ANNAT hash (går ej följa över tid)", a1 !== b);
check("hashen är inte IP-adressen", !a1.includes("1.2.3.4") && a1.length === 32);
check("ingen IP ger null", visitorKey(null, "2026-12-11") === null);

// Rappen
const rows = [
  { day: "2026-12-11", path: "/", source: "instagram", visitor: "v1" },
  { day: "2026-12-11", path: "/", source: "instagram", visitor: "v1" },  // samma besökare
  { day: "2026-12-11", path: "/legal", source: "instagram", visitor: "v2" },
  { day: "2026-12-10", path: "/", source: "direct", visitor: "v3" },
  { day: "2026-12-10", path: "/", source: "google", visitor: "v4" },
];
const r = report(rows, { days: 30 });

check("räknar alla visningar", r.totals.views === 5, String(r.totals.views));
check("unika besökare räknas per dag (v1 två gånger samma dag = 1)", r.totals.visitors === 4, String(r.totals.visitors));
check("dagar sorterade nyast först", r.days[0].day === "2026-12-11" && r.days[1].day === "2026-12-10");
check("dagens visningar", r.days[0].views === 3, String(r.days[0].views));
check("dagens unika", r.days[0].visitors === 2, String(r.days[0].visitors));
check("källor sorterade på antal", r.sources[0].source === "instagram" && r.sources[0].views === 3);
check("andel uträknad", r.sources[0].share === 60, String(r.sources[0].share));
check("sökvägar räknade", r.paths[0].path === "/" && r.paths[0].views === 4, JSON.stringify(r.paths[0]));
check("tomt underlag ger nollor, inte krasch", (() => { const e = report([]); return e.totals.views === 0 && e.days.length === 0; })());
check("null-rader kraschar inte", (() => { const e = report([null, {}, { day: null }]); return e.totals.views === 0; })());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
