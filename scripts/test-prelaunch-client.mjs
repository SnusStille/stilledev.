// © 2026 Stilledev. All rights reserved.
//
// The client layer, checked without a browser.
//
// Two bugs shipped that a browser would have shown instantly and no build step
// touched:
//
//   1. The countdown was created but never told to become visible. CSS holds it
//      at opacity 0 until it carries data-visible="true"; the script built the
//      element and never set the attribute. Present, invisible, silent.
//
//   2. The scroll boundary read scrollTop from .FXScroll. Which element holds
//      the offset is an implementation detail of the scene; asserting one
//      selector meant the boundary never fired.
//
// Neither is a logic error a unit test would catch on its own. Both are
// contract errors between the script and its own stylesheet, and between the
// script and the DOM it assumes. So that is what is checked here.
//
// Run: node scripts/test-prelaunch-client.mjs

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const script = readFileSync(path.join(root, "assets/js/stilledev-prelaunch.js"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "");
const css = readFileSync(path.join(root, "assets/css/stilledev-prelaunch.css"), "utf8");

let pass = 0;
const failures = [];

function check(name, condition, detail) {
    if (condition) pass += 1;
    else failures.push(detail ? `${name} — ${detail}` : name);
}

/* ------------------------------------------------------------------ *
 * Every class the script creates is styled somewhere
 * ------------------------------------------------------------------ */

{
    // Classes built inside the script, e.g. className = "prelaunch-reveal" and
    // class="prelaunch-dev-panel" in the markup it writes.
    const created = new Set();
    for (const match of script.matchAll(/class(?:Name)?\s*=\s*["']([^"']+)["']/g)) {
        for (const name of match[1].split(/\s+/)) {
            if (name.indexOf("prelaunch-") === 0) created.add(name);
        }
    }

    for (const name of created) {
        const styled = css.includes("." + name);
        const isDebug = name === "prelaunch-debug";
        check(`"${name}" is styled or intentionally unstyled`, styled || isDebug,
            isDebug ? "" : "created in JS, absent from CSS");
    }
}

/* ------------------------------------------------------------------ *
 * Anything CSS hides until told otherwise must be told
 * ------------------------------------------------------------------ */

{
    // An element held at opacity 0 with a state selector needs the script to
    // set that state. This is the exact shape of the countdown bug.
    const hidden = [];
    for (const match of css.matchAll(/\.(prelaunch-[a-z-]+)\s*\{([^}]*)\}/g)) {
        const body = match[2];
        if (/opacity:\s*0\s*(;|\})/.test(body) && !/opacity:\s*0[.\d]/.test(body)) {
            hidden.push(match[1]);
        }
    }

    for (const name of hidden) {
        // The reveal veil is driven by inline style, so it is exempt; it sets
        // opacity directly rather than through a class or attribute.
        if (name === "prelaunch-reveal-scrim") continue;

        const selectorMatch = css.match(
            new RegExp("\\." + name.replace(/-/g, "\\-") + "\\[([a-z-]+)=\"?([a-z]+)\"?\\]"),
        );
        if (!selectorMatch) continue;

        const attribute = selectorMatch[1];
        check(`the script sets ${attribute} on .${name}`,
            script.includes(attribute), "CSS gates visibility on it");
    }
}

/* ------------------------------------------------------------------ *
 * The countdown must actually be shown
 * ------------------------------------------------------------------ */

{
    check("the countdown is created", /buildCountdown\(\)/.test(script));
    check("the countdown is told to become visible",
        /setAttribute\(\s*["']data-visible["']\s*,\s*["']true["']\s*\)/.test(script));
    check("the countdown stops at zero rather than counting negatives",
        /remaining\s*<=\s*0/.test(script));
    check("the countdown does not repaint faster than once a second",
        !/setInterval\(\s*tickCountdown\s*,\s*(?:[0-9]{1,2}|[0-9]{2}[0-9])\s*\)/.test(script),
        "interval shorter than 1000ms");
}

/* ------------------------------------------------------------------ *
 * The boundary must not depend on one element's implementation
 * ------------------------------------------------------------------ */

{
    check("the scroll root is discovered, not assumed",
        /function scrollRoot\(\)/.test(script));
    check("the boundary measures with a rect, not offsetTop",
        /getBoundingClientRect\(\)/.test(script) && !/\.offsetTop\b/.test(script),
        "offsetTop resolves against the wrong ancestor in this scene");
    check("scroll is captured at the document, so any scroller is seen",
        /on\(\s*document\s*,\s*["']scroll["']/.test(script) &&
        /capture:\s*true/.test(script));
    check("the boundary has a keyboard path",
        /PageDown/.test(script));
    check("the boundary has a route path",
        /\/work/.test(script));
}

/* ------------------------------------------------------------------ *
 * The scene is built late, and the boundary must wait for it
 * ------------------------------------------------------------------ */

{
    // Measured in a real browser: /api/release resolved at 108ms, .FXScroll did
    // not exist until 1183ms, and it did not reach full height until later
    // still. Attaching the boundary at 108ms meant attaching to nothing; the
    // listener was never installed and the boundary never fired. Attaching at
    // 1183ms read an offset of zero and fired at the top of the page.
    check("the boundary waits for the scene rather than assuming it",
        /function whenSceneReady/.test(script) && /whenSceneReady\(/.test(script));
    check("the readiness test requires a plausible boundary, not just an element",
        /at > floor/.test(script) && /innerHeight \* 1\.5/.test(script));
    check("readiness requires two agreeing measurements",
        /readyAt/.test(script) && /Math\.abs\(at - state\.readyAt\)/.test(script));
    check("a boundary of zero can never fire",
        /at < window\.innerHeight\) return/.test(script));
    check("readiness gives up rather than polling forever",
        /attempt > 300/.test(script));

    check("the scroll lock remembers what it overwrote",
        /previousOverflow/.test(script));
    check("unlocking restores the engine's own overflow",
        /root\.style\.overflow = state\.previousOverflow/.test(script),
        'writing "" removes the stylesheet rule the scene scrolls with');
    check("there is a cooldown between reveals",
        /state\.cooldown = false/.test(script));
}

/* ------------------------------------------------------------------ *
 * The layer must not depend on the API to exist
 * ------------------------------------------------------------------ */

{
    // Both the countdown and the boundary lived behind a single fetch. When
    // that fetch failed — a preview behind SSO, a blocked request, a slow edge
    // — the visitor got neither, and nothing on the page said why. The
    // countdown knows its own date; the boundary is a scroll listener.
    check("a failed release call still applies the layer",
        /\.catch\(function \(error\) \{[\s\S]{0,900}?settle\(/.test(script),
        "the catch must call settle, not return");
    check("there is a compiled-in release date to fall back to",
        /RELEASE_FALLBACK/.test(script) && /Date\.parse\(RELEASE_FALLBACK\)/.test(script));
    check("the fallback date is the configured release",
        script.includes("2027-01-01T00:00:00+01:00"));
    check("the source of the release time is distinguishable",
        /source: "api"/.test(script) && /source: "fallback"/.test(script));
}

/* ------------------------------------------------------------------ *
 * A session must never switch the layer off
 * ------------------------------------------------------------------ */

{
    // apply() returned early for any authenticated session that was not in
    // public preview. That cancelled the countdown and the boundary for the
    // one person who has to be able to check them — the developer — and said
    // nothing on the page. Both checks below failed against that version.
    check("apply() does not return early for a developer",
        !/if \(stateData\.authenticated && !stateData\.preview\) return;/.test(script));
    check("the release call passes the session flag through",
        /authenticated: data\.authenticated/.test(script),
        "without it the preview branch can never be reached");
    check("the report is reachable from the console",
        /__stilledevPrelaunch\.report = function/.test(script));
    check("the report names the layer's version",
        /version: "/.test(script));
}

/* ------------------------------------------------------------------ *
 * It must run at all
 * ------------------------------------------------------------------ */

{
    check("boot cannot throw before it has traced anything",
        !/^\s*function boot\(\)\s*\{\s*if\s*\(document\.body\.hasAttribute/m.test(script),
        "document.body may be null under defer");
    check("boot is wrapped", /try\s*\{[\s\S]{0,400}catch\s*\(/.test(script));
    check("a failed release call does not leave a broken page",
        /\.catch\(/.test(script));
    check("the layer refuses to run on the legal centre",
        /data-policy-entry/.test(script));
}

/* ------------------------------------------------------------------ */

if (failures.length) {
    console.error(`\n${failures.length} failed, ${pass} passed\n`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}

console.log(`${pass} passed, 0 failed`);
