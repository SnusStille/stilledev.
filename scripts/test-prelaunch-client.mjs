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

const read = (relative) => readFileSync(path.join(root, relative), "utf8");
const script = read("assets/js/stilledev-prelaunch.js")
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
 * The standing clock must actually be shown — and must leave
 * ------------------------------------------------------------------ */

{
    // The owner asked for it back, with a rule the first version did not
    // have: the date and a small countdown in the background of everything,
    // visible only while the page is at the top. So the clock is built only
    // while the gate is on, it is told to become visible (created but never
    // shown is the shape of the bug this file was written for), and the
    // script hides it the moment the page scrolls.
    check("the standing clock is built behind the scene",
        /className = "prelaunch-countdown"/.test(script) &&
        /html\[data-prelaunch-locked="true"\] \.prelaunch-countdown\s*\{/.test(css),
        "built only while the gate is on, and styled only there");
    check("the clock is told to become visible, not merely created",
        /setAttribute\("data-visible"/.test(script) &&
        /\.prelaunch-countdown\[data-visible="true"\]/.test(css),
        "created but never shown is the shape of the shipped bug");
    check("the clock names the date Release date",
        /className = "prelaunch-countdown-label"/.test(script) &&
        /COPY\.release/.test(script),
        "the same words the announcement carries");
    check("the clock leaves the screen when the page scrolls",
        /function onPageScroll/.test(script) &&
        /scrollPosition\(\) > scrollHideLine\(\)/.test(script) &&
        /away \? "false" : "true"/.test(script),
        "it may only be seen while the page is at the top");
    check("the owner without devmode is offered the switch on the gate",
        /state\.ownerNoDev = Boolean\(stateData\.authenticated\) && isOwner && !stateData\.devmode/.test(script) &&
        /data-devmode-ask/.test(script) &&
        /action: "devmode", devmode: true/.test(script) &&
        /if \(state\.running && veil\) offerDevmode/.test(script) &&
        !/stilledev\.devmode\.asked|showAccessScreen\("gate"\)/.test(script),
        "the owner switch belongs to an already open gate");
    check("on a phone the block is smaller, lower and leaves sooner",
        /@media \(max-width: 700px\)/.test(css) &&
        /html\[data-prelaunch-locked="true"\] \.prelaunch-countdown \{[^}]*top: 88px/.test(css.replace(/\n/g, " ")) &&
        /function scrollHideLine\(\)/.test(script) &&
        /window\.innerWidth <= 700 \? 20 : 48/.test(script),
        "the owner saw Release date and the countdown hanging over the Work section");
    check("the clock carries the date and a live countdown under it",
        /function renderCountdown\(\) \{[\s\S]{0,160}?countdown\.date\.textContent = dateFromISO\(/.test(script) &&
        /className = "prelaunch-countdown-timer"/.test(script) &&
        /function tickCountdown\(/.test(script) &&
        /setInterval\(tickCountdown, 1000\)/.test(script) &&
        /clearInterval\(countdown\.timer\)/.test(script),
        "the owner asked for the countdown back — under the date, ticking, stopped with the clock");
    check("devmode carries its own badge, and visitors never get the node",
        /className = "prelaunch-devbadge"/.test(script) &&
        /if \(devBadge \|\| !state\.developer \|\| !document\.body\) return;/.test(script) &&
        /buildDevBadge\(\)/.test(script) &&
        /stopDevBadge\(\)/.test(script) &&
        /\.prelaunch-devbadge/.test(css),
        "proof the cookie works, one click back to the panel, zero cost to a visitor");
    check("the clock stops with the layer",
        /function stopCountdown\(\) \{[\s\S]{0,260}?countdown\.root\.parentNode\.removeChild\(/.test(script));
    check("the clock sits under the scene, not over it",
        /\.prelaunch-countdown \{[^}]*z-index:\s*1/.test(css.replace(/\n/g, " ")),
        "the canvas is drawn with alpha; behind it is the background of all");
    check("the clock waits for the scene's own ready event",
        /addEventListener\("stilledev-scene-ready"/.test(script) &&
        /!sceneReady \|\| scrollPosition\(\) > scrollHideLine\(\)/.test(script),
        "date and countdown must not show under the loading screen");

    // The announcement itself. Four figures, in the site's own type, under the
    // date — and only while the veil is up.
    check("the announcement carries days, hours, minutes and seconds",
        /key: "days"/.test(script) && /key: "hours"/.test(script) &&
        /key: "minutes"/.test(script) && /key: "seconds"/.test(script));
    check("the announcement names the release date rather than saying 'opening in'",
        /release: "Release date"/.test(script),
        "the owner asked for 'release date'");
    check("the figures are written before the veil fades in",
        /tickVeil\(\);\s*\n\s*v\.line\.textContent/.test(script),
        "otherwise a row of dashes slides into view");
    check("the announcement's clock is stopped when the veil leaves",
        /function stopVeilClock/.test(script) &&
        /stopVeilClock\(\);\s*\n\s*if \(!veil\)/.test(script));
    check("the clock ticks once a second and no faster",
        /setInterval\(tickVeil, 1000\)/.test(script));
    check("the figures are zero-padded so the row does not jitter",
        /parts\[key\] < 10 \? "0"/.test(script));
    check("the countdown arithmetic floors remaining time rather than rounding up",
        /Math\.floor\(total \/ 86400\)/.test(script),
        "a veil that says 1 day and then jumps to 0 is worse than one that floors");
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
    check("the layer hands over at zero rather than counting negatives",
        /remaining <= 0/.test(script) || /Date\.now\(\) >= at\) releaseNow\(\)/.test(script));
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
    // GLUI.PREVENT_INTERACTION is not the answer, and shipping it was a
    // regression the owner felt immediately: the whole site stopped responding.
    // The flag guards the scene's interaction component, which is what every
    // navigation, hover and control on the page runs through, so setting it
    // does not block one link — it blocks the page. These assertions exist so
    // it cannot come back.
    check("the gate never touches the scene's global interaction flag",
        !/PREVENT_INTERACTION\s*=\s*true/.test(script),
        "it disables the entire interaction component, not one link");
    check("the gate never touches the scene's default-interaction flag",
        !/PREVENT_DEFAULT_INTERACTION\s*=\s*true/.test(script));
    check("the canvas is armed with a capture-phase shield",
        /function installCanvasShield/.test(script) &&
        /addEventListener\("click", swallow, true\)/.test(script),
        "the scene's handler is a closure with no reachable URL; the region is");
    check("the shield only swallows clicks that land on the canvas",
        /elementFromPoint/.test(script) && /closest\("canvas"\)/.test(script),
        "a shield that swallows everything is the bug it replaced");
    check("the shield recognises the engine's UI layer over the canvas",
        /closest\("#Stage"\)/.test(script),
        "the engine's DOM answers elementFromPoint first; canvas alone never armed");
    check("the shield is removed with the layer",
        /removeEventListener\("click", swallow, true\)/.test(script));
    check("the shield does nothing once the gate is off",
        /if \(!state\.active\) return/.test(script));
    check("a tap on a project in Work is answered with one small line — nothing else",
        /function releaseTap/.test(script) &&
        /addEventListener\("pointerup", releaseTap, true\)/.test(script) &&
        /if \(atWorkSection\(\)\) \{[\s\S]{0,900}?var found = projectAtPoint\(event\.clientX, event\.clientY\);\s*if \(found\) showProjectNotice\(found\);\s*else hideProjectNotice\(\);/.test(script) &&
        !/if \(atWorkSection\(\)\) \{[\s\S]{0,900}?runMoment\(\{ long: false, target: window\.location\.href \}\)/.test(script) &&
        !/showProjectNotice\(projectAtPoint\(/.test(script),
        "like Labs: the project never opens — and the only thing that may come up is the release date");
    check("a project hit is a leaf's exact name, not an ancestor's text",
        /function projectAtPoint\(x, y\)/.test(script) &&
        /if \(!node\.children \|\| node\.children\.length === 0\)/.test(script) &&
        /matchProject\(list, text, true\)/.test(script) &&
        !/var text = node\.textContent[\s\S]{0,120}?matchProject\(list, text\);/.test(script),
        "a wrapper around several labels made every tap find a project");

    check("the answer is a card: which project, and where all of them open",
        /function showProjectNotice\(/.test(script) &&
        /Explore the full project from /.test(script) && !/Math\.min\(list\.length, 14\)/.test(script) && /The collection opens /.test(script) &&
        /"Project " \+ pad\(found\.index \+ 1, 2\)/.test(script) &&
        /window\.CMS_DATA && window\.CMS_DATA\.projects/.test(script) &&
        /function projectFromPath\(pathname\)/.test(script),
        "Project 03, the name, and the sentence that says all of them open on the date");
    check("Notify me sits under the countdown and leads to the mail field",
        /className = "prelaunch-notify"/.test(script) &&
        /window\.StilledevContact\.open\(\)/.test(script) &&
        /stilledev-notify-request/.test(script) &&
        !/prelaunch-calendar|downloadReleaseCalendar/.test(script) &&
        /textContent = "Notify me"/.test(script) &&
        /buildReleaseActions\(\);/.test(script) &&
        /syncNotifyPosition\(\);/.test(script) &&
        /if \(releaseActions\) releaseActions\.setAttribute\("data-visible"/.test(script) &&
        /if \(releaseActions && releaseActions\.parentNode\) releaseActions\.parentNode\.removeChild/.test(script) &&
        /\.prelaunch-release-actions \{[^}]*z-index:\s*999000/.test(css.replace(/\n/g, " ")) &&
        /\.prelaunch-release-actions \{[^}]*pointer-events:\s*none/.test(css.replace(/\n/g, " ")) &&
        /\.prelaunch-release-actions\[data-visible="true"\][^{]*\{[^}]*pointer-events:\s*auto/.test(css.replace(/\n/g, " ")),
        "opens the existing Contact scene and focuses the email field in the same document");
    check("the Labs address without Devmode gets the black screen and goes home",
        /function isLabsPath\(pathname\)/.test(script) &&
        /runMoment\(\{ long: false, target: legacy \? "\/oliver-stille" : url\.href \}\)/.test(script) &&
        /anchor\.origin === window\.location\.origin && isLabsPath\(anchor\.pathname\)/.test(script) &&
        /replaceState\(null, "", "\/"\)/.test(script),
        "the same three lines a project gets, and the URL returns to the landing behind it");
    check("the release block sits higher, and the wait follows into the tab",
        /html\[data-prelaunch-locked="true"\] \.prelaunch-countdown \{[^}]*top: 64px/.test(css.replace(/\n/g, " ")) &&
        css.includes("top: 186px") &&
        /document\.title = next\.d \+ "d "/.test(script) &&
        /pageTitle: document\.title/.test(script) &&
        /document\.title = countdown\.pageTitle/.test(script) &&
        /classList\.add\("is-tick"\)/.test(script) &&
        /\.prelaunch-countdown-unit b\.is-tick/.test(css.replace(/\n/g, " ")),
        "the owner asked for it higher; the tab counts down and a moved cell gives one soft flash");
    check("the notify link points an arrow at the mail field",
        read("assets/js/stilledev-contact-notify.js").includes('classList.add("contact-notify-pointed")') &&
        read("assets/css/stilledev-contact-links.css").includes(".contact-notify.contact-notify-pointed .contact-notify-label::before") &&
        read("assets/css/stilledev-contact-links.css").includes("contact-notify-point"),
        "opened from #notify the label grows a ↓ over the field, and it leaves on the first keystroke");
    check("a project that opens anyway is closed by the route itself, silently",
        /function denyProject\(\)/.test(script) &&
        /history\.back\(\)/.test(script) &&
        /new PopStateEvent\("popstate"\)/.test(script) &&
        /"pushState", "replaceState"\]\.forEach/.test(script) &&
        !/runMoment\(/.test(script.slice(script.indexOf("function denyProject"), script.indexOf("function forceHome"))),
        "the tap guard stops most projects; the wrapped router closes the rest — and neither answers with a screen");
    check("what they get instead is a black screen with three lines",
        /\.prelaunch-reveal-scrim \{[^}]*background:\s*#000/.test(css.replace(/\n/g, " ")) &&
        /prelaunch-reveal-devlead/.test(script) &&
        /data-veil-release-line/.test(script) &&
        /data-veil-try-line/.test(script) &&
        /Click anywhere to close\./.test(script),
        "the owner's ask: development mode, the release date, how long to wait");
    check("the date and the wait come from the release this page runs",
        /The release is set to " \+ dateFromISO\(state\.releaseAtISO\)/.test(script) &&
        /Please try again in " \+ tryPhrase\(\)/.test(script));
    check("Devmode announces itself instead of the gate screen vanishing",
        /showAccessScreen\("devmode"\)/.test(script) &&
        /Devmode activated\./.test(script) &&
        /You can enter everything\./.test(script));
    check("a project link and a scripted route are blocked without a screen",
        /function isProjectHref\(/.test(script) &&
        /if \(isProjectHref\(anchor\)\) return;/.test(script) &&
        /if \(!isProjectHref\(target\)\) runMoment/.test(script),
        "like Labs: completely unclickable, and nothing comes up");
    check("the Devmode recheck runs even while a screen is up",
        /visibilityState[\s\S]{0,420}!state\.active \|\| state\.developer\) return/.test(script) &&
        !/visibilityState[\s\S]{0,420}state\.running\) return/.test(script),
        "a click screen left over from before Devmode switched on must not swallow the check");
    check("the date text only follows an answer whose instant differs",
        /if \(data\.releaseAt && data\.releaseAtMs && data\.releaseAtMs !== state\.releaseAt\)/.test(script),
        "an answer that agrees to the millisecond must not re-render the date through UTC");
    check("a drag or a long press never raises it",
        /moved > 10 \|\| Date\.now\(\) - tap\.at > 900/.test(script) &&
        !/lastScrollInput < 1000/.test(script),
        "movement and duration decide; a scroll timer was hiding the barrier behind real taps");
    check("a scripted navigation is still checked against the public rule",
        /blocked scripted navigation/.test(script) && /if \(restricted\(target\)\)/.test(script));
    check("the page the visitor is already on is public",
        /if \(href === "\/"\) return true/.test(script),
        "Studio points at this page and Legal is public in full — both stay live");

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
        /at < window\.innerHeight \* 0\.5\) return/.test(script));
    check("readiness gives up rather than polling forever",
        /attempt > 300/.test(script));

    // The lock has to cover every element that can scroll, and hand each one
    // back exactly what it took. A single remembered value was enough while
    // there was a single element; on a phone there are three, and restoring
    // one of them is how a "held" page came back still held.
    check("the scroll lock remembers what it overwrote, per element",
        /state\.held\.push\(\{ node:/.test(script));
    check("unlocking restores the engine's own overflow",
        /held\[i\]\.node\.style\.overflow = held\[i\]\.overflow \|\| ""/.test(script),
        'writing "" removes the stylesheet rule the scene scrolls with');
    check("the lock names the document, not only the container",
        /lockableScrollers/.test(script) && /document\.scrollingElement/.test(script));
    check("there is a cooldown between reveals",
        /state\.cooldown = false/.test(script));
}

/* ------------------------------------------------------------------ *
 * The phone scrolls a different element
 * ------------------------------------------------------------------ *
 *
 * hydra's mobile path sets HYDRA_MOBILE_SCROLL, and when it is on the engine
 * stops scrolling its own container and lets the document scroll. .FXScroll is
 * still in the DOM and still passes every "is this a scroller?" test, but its
 * scrollTop stays at zero — so a boundary check that read it never fired at the
 * boundary on a phone, and the work section was readable before anything
 * stopped the visitor. That is the bug the owner described.
 */

{
    check("the scroll position is read from whichever element carries it",
        /function scrollPosition\(\)/.test(script));
    check("the document is a candidate, not just the container",
        /documentScroller\(\)/.test(script) && /document\.scrollingElement/.test(script));
    check("the boundary is measured in the same space as the position",
        /function boundaryInScrollSpace\(\)/.test(script));
    check("the largest offset wins, so moving between elements cannot reset it",
        /if \(doc && doc\.scrollTop > best\) best = doc\.scrollTop/.test(script));
    check("the document's own scroll event is listened to",
        /if \(doc\) on\(doc, "scroll"/.test(script));
    check("a gesture is watched, because momentum scroll does not report",
        /function startGestureWatch/.test(script) && /setInterval\(checkBoundary, 60\)/.test(script));
    check("the gesture watch stops itself",
        /function stopGestureWatch/.test(script) && /touchend/.test(script));
    check("a phone does not wait for a scroller class that never comes",
        /if \(doc\) \{[\s\S]{0,220}callback\(scrollRoot\(\) \|\| doc\)/.test(script));
    check("the glide home moves whichever element is actually scrolled",
        /targets = lockableScrollers\(\)\.filter/.test(script));
}

/* ------------------------------------------------------------------ *
 * Nothing on the page may be reachable while the veil is up
 * ------------------------------------------------------------------ *
 *
 * This was the leak. The veil sat at z-index 999994 and the footer at 999997,
 * the contact sheet at 999998 and the signature at 999999 — so the scrim dimmed
 * the scene and everything else floated on top of it in full brightness. On a
 * phone the contact sheet is bottom-anchored and the footer is three lines
 * under it, which is most of the screen. The visitor was looking at, and could
 * tap, the whole page while it was supposed to be gone.
 */

{
    const css = read("assets/css/stilledev-prelaunch.css");

    const zOf = (text, selector) => {
        const block = new RegExp(selector + "\\s*\\{([^}]*)\\}").exec(text);
        const z = block && /z-index:\s*(\d+)/.exec(block[1]);
        return z ? Number(z[1]) : null;
    };

    const veilZ = zOf(css, "\\.prelaunch-reveal");
    check("the veil has a z-index", veilZ !== null, String(veilZ));

    // Every layer the site puts on top of the scene, with the ceiling it must
    // stay under. Kept as a list rather than a regex over all CSS because the
    // point is that these specific pieces of chrome were above it.
    const chrome = [
        ["assets/css/stilledev-site-footer.css", "\\.stilledev-site-footer", "the footer"],
        ["assets/css/stilledev-contact-links.css", "\\.contact-directory--scene", "the contact sheet"],
        ["assets/css/stilledev-policy-scene.css", "\\[data-policy-open[^]]*\\]|\\.stilledev-policy-scene", "the policy scene"],
    ];

    for (const [file, selector, label] of chrome) {
        const z = zOf(read(file), selector);
        check(
            `${label} sits under the veil`,
            z === null || (veilZ !== null && z < veilZ),
            z === null ? "ingen z-index" : `${z} < ${veilZ}`,
        );
    }

    check("the signature and the footer links from index.html are under it too",
        veilZ !== null && veilZ > 999999,
        "the inline styles in index.html use 999999");
    check("the veil fits in a signed 32-bit integer", veilZ !== null && veilZ < 2147483647, String(veilZ));

    // Painted above is half of it. The other half is not accepting input.
    check("the page under the veil takes no pointer events",
        /html\[data-prelaunch-veil="true"\] body \{ pointer-events: none; \}/.test(css));
    check("the veil itself still does",
        /html\[data-prelaunch-veil="true"\] \.prelaunch-reveal \{ pointer-events: auto; \}/.test(css));
    check("the flag is set and cleared with the veil",
        /function markVeilUp/.test(script) &&
        /markVeilUp\(true\)/.test(script) &&
        /markVeilUp\(false\)/.test(script));
    check("a click during the moment cannot reach anything",
        /if \(state\.running\) \{[\s\S]{0,200}?stopImmediatePropagation/.test(script));
}

/* ------------------------------------------------------------------ *
 * The layer must not depend on the API to exist
 * ------------------------------------------------------------------ */

{
    // Both the countdown and the boundary lived behind a single fetch. When
    // that fetch failed — a preview behind SSO, a blocked request, a slow edge
    // — the visitor got neither, and nothing on the page said why. The
    // countdown knows its own date; the boundary is a scroll listener.
    // Anchored to fetchState() rather than to the first `.catch` in the file.
    // It used to match the first one anywhere, so adding an earlier catch —
    // the session fetch — made this fail while the behaviour it describes was
    // still correct. A test that reports a fault in the wrong function is
    // worse than no test.
    const releaseCall = script.slice(script.indexOf("fetchState()"));
    check("a failed release call still applies the layer",
        /\.catch\(function \(error\) \{[\s\S]{0,1600}?settle\(/.test(releaseCall),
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
    // The history here is two wrong answers in a row, and the check is written
    // so that neither can come back.
    //
    // First answer: a valid session cancelled the layer entirely, for owner and
    // guest alike. The one person who has to be able to check the countdown and
    // the boundary could not, and nothing on the page said why.
    //
    // Second answer: the layer ran for everybody. That fixed the developer's
    // view of the visitor view and broke the developer's own view of the site:
    // Devmode cleared the preview cookie, the gate let the owner through, and
    // the page still painted the countdown, held the scroll boundary and
    // swallowed clicks on the mark.
    //
    // The answer that is actually right is that the two states are different
    // and must be distinguished: the owner with Devmode on gets no layer at
    // all; the owner in public preview gets exactly the visitor's layer.
    check("apply() does not switch the layer off for every session",
        !/if \(stateData\.authenticated && !stateData\.preview\) return;/.test(script));

    // Third answer, and the one that holds: "signed in" is not "wants the
    // full site". The owner is signed in for thirty days at a time, so reading
    // the session as consent meant the owner could never see their own
    // pre-launch site, and the button labelled Enter Devmode could not give it
    // back to them because it only cleared the preview cookie.
    //
    // Devmode is now a cookie the panel sets. Absent is the visitor's view,
    // which is the correct default for everybody, the owner included.
    check("devmode is decided by an explicit flag, not by being signed in",
        /stateData\.devmode === true/.test(script),
        "being signed in is not the same as asking for the full site");

    check("a guest developer's session still counts as the grant",
        /isOwner \? stateData\.devmode === true : true/.test(script),
        "they hold a token the owner handed them, and have no panel to press");

    check("the same reading is used when the session arrives late",
        /var correctiveOwner = data\.role === "owner" \? data\.devmode === true : true/.test(script),
        "otherwise the layer is torn down again the moment the session answers");

    check("apply() stands down for that developer",
        /if \(state\.developer\) \{/.test(script) && /the layer stands down/.test(script));

    check("a developer in public preview still gets the visitor layer",
        /developer, public preview/.test(script));

    // The fault itself: the flag was read off the release response, where the
    // key has never existed, so it was undefined for everybody including the
    // owner. /api/auth/session is the endpoint built to answer it.
    check("the session is asked for by calling /api/auth/session",
        /fetch\("\/api\/auth\/session"/.test(script),
        "the release endpoint is a clock and must stay one");
    check("the layer no longer reads a session flag off the release response",
        !/authenticated: data\.authenticated/.test(script),
        "that key does not exist there; it was the whole bug");
    check("the session answer survives the release endpoint failing",
        /return who\.then/.test(script),
        "otherwise Devmode works only when /api/release happens to answer");

    check("the report is reachable from the console",
        /__stilledevPrelaunch\.report = function/.test(script));
    check("the report names the layer's version",
        /version: "/.test(script));
    check("the report says whether this is a developer",
        /developer: state\.developer/.test(script));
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
    check("the date repaints after a correction",
        /renderCountdown\(\);[\s\S]{0,80}\}\n\s*return;/.test(script) ||
        /release time corrected[\s\S]{0,200}renderCountdown/.test(script));
    check("the effective release comes from /api/config, with /api/release as the witness",
        /fetch\("\/api\/config"[\s\S]{0,420}?fetch\("\/api\/release"/.test(script),
        "a date changed in the panel must show on the standing clock");
    check("a tab returning to the front re-asks who this is",
        /visibilitychange/.test(script) &&
        /source: "recheck"/.test(script),
        "a stale shield must not outlive the Devmode that lifted it");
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

/* ------------------------------------------------------------------ *
 * One announcement, one card
 * ------------------------------------------------------------------ *
 *
 * The owner counted two cards on one scroll-down: the date arrived, and
 * 900ms later the countdown joined it as a second composition. The
 * boundary could also re-fire on every crossing. These checks are the
 * contract the fix was written against; the third one now guards the
 * other direction — the scroll timer that once silenced real taps was
 * removed when the owner reported the barrier never firing at all.
 */

{
    check("countdownen hör till samma kort som datumet (ingen andra fas)",
        !/wait\(900\)\.then/.test(script),
        "revealDate väntar fortfarande 900ms innan siffrorna dyker upp");
    check("gränsen avspelas en gång per sidload",
        /state\.boundaryPlayed = true/.test(script) &&
        /if \(state\.boundaryPlayed\) return/.test(script));
    check("ingen scroll-timer tystar längre det korta momentet",
        !/lastScrollInput < 1000/.test(script),
        "tiden efter en scroll dolde barriären för äkta klick");
}

/* ------------------------------------------------------------------ */

if (failures.length) {
    console.error(`\n${failures.length} failed, ${pass} passed\n`);
    for (const failure of failures) console.error("  FAIL  " + failure);
    process.exit(1);
}

console.log(`${pass} passed, 0 failed`);
