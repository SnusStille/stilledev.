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

    // One writer, and it is the one that knows the scene is up. tickCountdown
    // used to set the attribute on its first tick, which runs when the layer is
    // built — so the countdown was on screen for the entire loading screen.
    // That is exactly what the owner saw and reported. Only revealWhenSceneIsUp
    // may turn it on now.
    const tick = script.slice(script.indexOf("function tickCountdown"), script.indexOf("function startCountdown"));
    check("the tick does not turn the layer on",
        !/setAttribute\(\s*["']data-visible["']/.test(tick),
        "only revealWhenSceneIsUp may reveal it");
    check("the reveal waits for the scene's own ready event",
        /stilledev-scene-ready/.test(script),
        "polling a class owned by another script is not a readiness signal");
    check("a visitor with no scene still learns the date",
        /COUNTDOWN_FALLBACK_MS/.test(script) && /announced && !pending/.test(script));
    check("the countdown does not sit over the mark",
        /\.prelaunch-countdown\s*\{[^}]*top:\s*clamp/.test(css),
        "the owner asked for it above the S, on its own band");
    check("the countdown stops at zero rather than counting negatives",
        /remaining\s*<=\s*0/.test(script));
    check("the countdown does not repaint faster than once a second",
        !/setInterval\(\s*tickCountdown\s*,\s*(?:[0-9]{1,2}|[0-9]{2}[0-9])\s*\)/.test(script),
        "interval shorter than 1000ms");
}

/* ------------------------------------------------------------------ *
 * The site opens by itself at the release, with nothing done by hand
 * ------------------------------------------------------------------ */

{
    // The owner's requirement: when the release date arrives the whole site
    // opens for everybody, and the countdown goes away. Three separate places
    // have to agree for that to be true, so all three are checked.

    // 1. The gate. It reads the clock per request; `auto` is production.
    check("the gate is clock-driven rather than a deploy",
        /now < releaseAt\(\)\.getTime\(\)/.test(
            readFileSync(new URL("../lib/release.mjs", import.meta.url), "utf8")));

    // 2. The client must not paint a layer on a site the server says is open.
    check("the layer refuses to apply once the server says the site is open",
        /stateData\.preLaunch === false/.test(script),
        "otherwise a countdown keeps counting on an open site");
    check("the release answer's preLaunch flag is passed through",
        /preLaunch: data\.preLaunch/.test(script),
        "without it apply() cannot see the flag");

    // 3. A visitor already on the page has to be handed the open site. The
    //    gate opening in the middleware is invisible to a tab that was
    //    rendered while it was closed.
    check("a visitor standing on the page is handed over at the release",
        /function releaseNow\(\)/.test(script) && /location\.reload\(\)/.test(script));
    check("the handover happens once, not once per tab",
        /sessionStorage\.setItem\(HANDOVER_KEY/.test(script));
    check("the handover is armed from the release timestamp",
        /scheduleHandover\(state\.releaseAt\)/.test(script));
    check("a page that slept through the release hands over on wake",
        /Date\.now\(\)\s*>=\s*at\)\s*releaseNow\(\)/.test(script));
    check("the countdown removes itself at zero rather than showing 00",
        /stopCountdown\(\);\s*\n\s*releaseNow\(\)/.test(script));
}

/* ------------------------------------------------------------------ *
 * A restricted destination must be unreachable through the canvas too
 * ------------------------------------------------------------------ */

{
    // The owner reported this twice. The footer link was stopped correctly, and
    // the mark behind the contact column still took him to /oliver-stille —
    // because that click is not a link. It is a 3D hover target inside the
    // scene whose callback runs window.location.assign(), which never enters
    // the document's click chain, so no capture-phase listener can see it.
    check("the scene's pointer pipeline is muted while the gate is on",
        /glui\.PREVENT_INTERACTION = true/.test(script),
        "canvas clicks bypass the DOM entirely");
    check("the flags are re-applied, not set once before GLUI exists",
        /function mute\(\)/.test(script) && /setInterval/.test(script));
    check("the flags are released when the layer is destroyed",
        /glui\.PREVENT_INTERACTION = false/.test(script));
    check("a scripted navigation is still checked against the public rule",
        /blocked scripted navigation/.test(script) && /if \(restricted\(target\)\)/.test(script));

    // Two obvious approaches do not work, and both were verified in a browser:
    // location.assign cannot be reassigned (silent no-op) and window.location
    // cannot be redefined (throws). The guard therefore shadows the global with
    // an object that forwards the real one and diverts only the two navigating
    // methods. These assertions exist so nobody "simplifies" it back.
    check("the guard shadows location with a forwarding object",
        /Object\.defineProperty\(window, "location"/.test(script) &&
        /function installNavigationGuard/.test(script),
        "location.assign cannot be replaced, and location cannot be redefined");
    check("a diverted navigation lands in the iframe, not this page",
        /frame\.contentWindow\.location\.href/.test(script));
    check("the guard is removed when the layer is destroyed",
        /configurable: true, writable: true, value: real/.test(script));
    check("the guard is removed when the layer is destroyed",
        /Object\.defineProperty\(window, "location", \{\s*\n\s*configurable: true, writable: true/.test(script));
    check("the 3D target's real destination is what is checked",
        script.includes("/oliver-stille") || /isPublicHref/.test(script));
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
 * Nothing may be able to hang the layer to a stop
 * ------------------------------------------------------------------ */

{
    // Vercel's SSO redirects every request on a protected deployment to a login
    // page that then fails CORS. The fetch promise never settles — not rejects,
    // never resolves — so a .catch never runs either. Measured on the real
    // preview: trace had one entry, active was false, and the page was silent.
    check("the release call has a timeout of its own",
        /FETCH_TIMEOUT/.test(script) && /setTimeout\([\s\S]{0,200}reject/.test(script),
        "fetch has no timeout; a redirect-and-fail login page hangs it forever");
    check("the timeout rejects rather than resolving a guess",
        /timed out after/.test(script));

    check("the layer applies before the network is consulted",
        /settle\(\{[\s\S]{0,160}source: "compiled-in"/.test(script));
    check("applying first is not conditional on the fetch",
        script.indexOf('source: "compiled-in"') < script.indexOf("fetchState()\n"),
        "the compiled-in apply must come textually before the fetch");
    check("a late server answer corrects rather than re-applies",
        /if \(state.active\)/.test(script) && /release time corrected/.test(script));
    check("the countdown repaints after a correction",
        /tickCountdown\(\);[\s\S]{0,80}\}\n\s*return;/.test(script) ||
        /release time corrected[\s\S]{0,200}tickCountdown/.test(script));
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
