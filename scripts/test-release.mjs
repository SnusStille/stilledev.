#!/usr/bin/env node
// api/release.mjs bär en kopia av release-klockan, för att kunna svara utan
// att importera något alls — den är deployens kanariefågel, och en kanariefågel
// som drar in halva kodbasen mäter inte längre det den ska mäta.
//
// Priset för det är två kopior av samma sanning. Det här testet är vad som gör
// priset hanterbart: kopian får inte glida ifrån originalet.
//
// Testet är medvetet skrivet så att det läser *källkoden* och inte importerar
// något. Importerar man api/release.mjs får man dess svar, men då har man också
// accepterat att det svarar — och det är just det man vill kunna ifrågasätta.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { RELEASE_AT_ISO, releaseInfo, effectiveRelease } from "../lib/release.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const canary = readFileSync(join(root, "api/release.mjs"), "utf8");

let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
    if (condition) {
        passed += 1;
        console.log(`  ok    ${label}${detail ? ` — ${detail}` : ""}`);
    } else {
        failed += 1;
        console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
    }
}

console.log("api/release.mjs");

// 1. Klockan. Kopian måste säga exakt samma sak som originalet.
const inlined = canary.match(/DEFAULT_RELEASE_AT\s*=\s*"([^"]+)"/);
check("bär en inbyggd release-klocka", Boolean(inlined), inlined?.[1] ?? "saknas");
check(
    "den inbyggda klockan är samma som lib/release.mjs",
    inlined?.[1] === RELEASE_AT_ISO,
    inlined?.[1] === RELEASE_AT_ISO
        ? RELEASE_AT_ISO
        : `api säger ${inlined?.[1]}, lib säger ${RELEASE_AT_ISO}`,
);

// Keep the clock in sync even when a visitor only gets the offline UI.
const source = path => readFileSync(join(root, path), "utf8");
const client = source("assets/js/stilledev-prelaunch.js");
for (const [file, declaration] of [
    ["middleware.js", /DEFAULT_RELEASE_AT\s*=\s*"([^"]+)"/],
    ["api/admin/data.mjs", /STILLEDEV_RELEASE_AT\s*\|\|\s*"([^"]+)"/],
    ["assets/js/stilledev-prelaunch.js", /RELEASE_FALLBACK\s*=\s*"([^"]+)"/],
]) {
    check(file + " follows the studio release", source(file).match(declaration)?.[1] === RELEASE_AT_ISO);
}
const launchDay = RELEASE_AT_ISO.slice(0, 10);
const projects = [...source("oliver-portfolio/public/studio/entry.js").matchAll(/completionDate:\s*"([^"]+)"/g)];
check("all four studio projects use the same release day",
    projects.length === 4 && projects.every(([, day]) => day === launchDay));
const shortDay = launchDay.slice(2).split("-").reverse().join("-");
check("the landing page fallback uses the release day", client.includes('date: "' + shortDay + '"'));

// 2. Samma tolkning av den. Två strängar kan vara lika och ändå betyda olika
//    saker om ena sidan tolkar dem som UTC och den andra som lokal tid.
const expectedMs = new Date(RELEASE_AT_ISO).getTime();
const info = releaseInfo();
check(
    "båda ger samma tidpunkt i millisekunder",
    info.releaseAtMs === expectedMs,
    `${info.releaseAtMs} = ${expectedMs}`,
);
check("release är före lansering just nu", info.preLaunch === true);

// 3. Avgränsningen. Kanariefågeln är en klocka och ska förbli en klocka. Vill
//    man veta något om inloggning ska man fråga /api/auth/session — inte den
//    här. Ett test som detta ska hålla endpoints smala, inte göra dem bredare.
check(
    "påstår ingenting om autentisering",
    !/cookie|session|token|password/i.test(canary),
    "ingen auth-logik i klockan",
);

// 4. Formen. Kanariefågeln ska vara synkron och utan importer — det är hela
//    poängen. Drar den in något är den inte längre ett oberoende vittne.
check(
    "importerar ingenting",
    !/^\s*import\s/m.test(canary),
    /^\s*import\s/m.test(canary) ? "hittade en import" : "ren",
);
check(
    "default-exporten är synkron",
    /export\s+default\s+(async\s+)?function/.exec(canary) &&
        !/export\s+default\s+async\s+function/.test(canary),
);

// 4. Den effektiva släppstexten. Klockan på sidan läser datumet rakt av ur
//    strängen, och releaseInfo() normaliserar den till UTC — som är
//    förra dagens datum för en midnattssläppt text. Överstyrningen får
//    därför aldrig gå genom normaliseringen.
const effective = effectiveRelease(null);
check(
    "effektiv release behåller släppets egen text, inte UTC",
    effective.releaseAt === (process.env.STILLEDEV_RELEASE_AT || RELEASE_AT_ISO).trim(),
    effective.releaseAt,
);
check(
    "texten och tidpunkten säger samma sak",
    Date.parse(effective.releaseAt) === effective.releaseAtMs,
    `${effective.releaseAt} = ${effective.releaseAtMs}`,
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
