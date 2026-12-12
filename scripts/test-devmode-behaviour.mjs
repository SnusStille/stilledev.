#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// The Devmode check, as behaviour rather than as a pattern match.
//
// The fault it exists to prevent was invisible to every test in this project.
// scripts/test-prelaunch-client.mjs reads the source and asserts that the
// right lines are present; they all were. The layer applied for everybody,
// because the client read `authenticated` off /api/release — a key that
// endpoint has never returned — so the owner's own page guarded itself against
// the owner, and Devmode appeared to do nothing at all.
//
// A test that greps for a variable name would have passed against that code.
// So this one runs the real file, in a stand-in for the browser, with a
// stand-in for fetch, and asks the question the owner asks: having pressed
// Enter Devmode, is the page still holding itself shut?
//
// Three cases, and all three matter:
//
//   owner, Devmode on        no layer at all — no veil, no lock, no shield
//   owner, public preview    exactly the visitor's layer
//   anonymous visitor        exactly the visitor's layer
//
// If the first case ever regresses, this file says so by name.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "assets/js/stilledev-prelaunch.js"), "utf8");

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

/* ------------------------------------------------------------------ *
 * A browser, near enough
 * ------------------------------------------------------------------ *
 *
 * Only what the layer touches before and during apply(): the element tree it
 * queries, the listeners it attaches, the attributes it sets, the timers it
 * schedules. Nothing is emulated that the layer does not reach for, so a
 * failure here is a failure in the layer rather than in this harness.
 */

function makeElement(tag = "div", attrs = {}) {
    const element = {
        tagName: String(tag).toUpperCase(),
        attributes: { ...attrs },
        style: {},
        children: [],
        parentNode: null,
        className: attrs.class || "",
        scrollTop: 0,
        scrollHeight: 1000,
        clientHeight: 800,
        hidden: false,
        listeners: {},
        setAttribute(name, value) { this.attributes[name] = String(value); },
        getAttribute(name) { return this.attributes[name] ?? null; },
        hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); },
        removeAttribute(name) { delete this.attributes[name]; },
        appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
        removeChild(child) {
            this.children = this.children.filter((entry) => entry !== child);
            child.parentNode = null;
            return child;
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest() { return null; },
        addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); },
        removeEventListener(type, handler) {
            this.listeners[type] = (this.listeners[type] || []).filter((entry) => entry !== handler);
        },
        getBoundingClientRect() { return { top: 0, left: 0, width: 390, height: 844, bottom: 844, right: 390 }; },
    };
    return element;
}

function makeWindow(routes) {
    const documentElement = makeElement("html");
    const body = makeElement("body");
    documentElement.appendChild(body);

    const stage = makeElement("div", { id: "Stage" });
    const fx = makeElement("div", { class: "FXScroll" });
    stage.appendChild(fx);
    body.appendChild(stage);

    // The scene's scroll sections. whenSceneReady() attaches the boundary
    // straight away on the document-scroller layout, and that layout is the
    // phone one — the case the boundary fix was written for. Without these the
    // harness would be claiming the boundary is broken when it is really just
    // waiting for a 3D scene that is not here.
    const sections = [
        makeElement("div", { class: "scrollElement" }),
        makeElement("div", { class: "scrollElement" }),
        makeElement("div", { class: "scrollElement" }),
    ];
    sections.forEach((section) => body.appendChild(section));

    const listeners = new Map();
    const timers = new Set();

    const document = {
        documentElement,
        body,
        readyState: "complete",
        hidden: false,
        title: "Stilledev",
        createElement: (tag) => makeElement(tag),
        querySelector(selector) {
            if (selector === ".FXScroll") return fx;
            if (selector === "#Stage") return stage;
            if (selector === "body") return body;
            return null;
        },
        querySelectorAll(selector) {
            if (selector === ".scrollElement") return sections;
            return [];
        },
        getElementById(id) { return id === "Stage" ? stage : null; },
        addEventListener(type, handler) { (listeners.get(type) || listeners.set(type, []).get(type)).push(handler); },
        removeEventListener(type, handler) {
            listeners.set(type, (listeners.get(type) || []).filter((entry) => entry !== handler));
        },
    };
    // Provide the accessor the layer actually uses.
    document.addEventListener = function (type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
    };

    const fetchCalls = [];

    const win = {
        document,
        location: { href: "https://www.stilledev.se/", origin: "https://www.stilledev.se", pathname: "/", search: "", reload() {} },
        navigator: { userAgent: "node-test" },
        innerWidth: 390,
        innerHeight: 844,
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
        setTimeout: (fn, ms) => { const id = timers.size + 1; timers.add(id); return id; },
        clearTimeout: (id) => timers.delete(id),
        setInterval: () => 1,
        clearInterval: () => {},
        requestAnimationFrame: (fn) => { fn(0); return 1; },
        cancelAnimationFrame: () => {},
        getComputedStyle: () => ({ overflowY: "auto", position: "relative", opacity: "1", display: "block" }),
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        addEventListener(type, handler) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(handler);
        },
        removeEventListener(type, handler) {
            listeners.set(type, (listeners.get(type) || []).filter((entry) => entry !== handler));
        },
        fetch(url, options) {
            fetchCalls.push(url);
            const answer = routes[String(url)];
            if (answer instanceof Error) return Promise.reject(answer);
            if (!answer) return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error("not found")) });
            return Promise.resolve({
                ok: true,
                status: 200,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve(answer),
            });
        },
        __stilledevTrace: [],
        console,
    };
    win.window = win;
    win.self = win;

    return { window: win, document, documentElement, body, fx, stage, listeners, fetchCalls };
}

/** Run the real file against this window and let its promises land. */
async function run(routes) {
    const browser = makeWindow(routes);
    const sandbox = {
        window: browser.window,
        document: browser.window.document,
        navigator: browser.window.navigator,
        location: browser.window.location,
        fetch: browser.window.fetch,
        console,
        setTimeout: browser.window.setTimeout,
        clearTimeout: browser.window.clearTimeout,
        setInterval: browser.window.setInterval,
        clearInterval: browser.window.clearInterval,
        requestAnimationFrame: browser.window.requestAnimationFrame,
        cancelAnimationFrame: browser.window.cancelAnimationFrame,
        getComputedStyle: browser.window.getComputedStyle,
        sessionStorage: browser.window.sessionStorage,
        localStorage: browser.window.localStorage,
        Promise,
        Date,
        Math,
        JSON,
        URL,
        Array,
        Object,
        Number,
        String,
        Boolean,
        RegExp,
        Error,
        isNaN,
        parseFloat,
        parseInt,
    };
    sandbox.globalThis = sandbox;

    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: "stilledev-prelaunch.js" });

    // Every fetch the layer makes resolves on a microtask; give it room to
    // finish both the release call and the session call before asking whether
    // the page is still locked.
    for (let i = 0; i < 40; i += 1) await Promise.resolve();

    return browser;
}

const RELEASE = {
    releaseAt: "2026-12-31T23:00:00.000Z",
    releaseAtMs: Date.parse("2026-12-31T23:00:00.000Z"),
    preLaunch: true,
    mode: "auto",
};

console.log("Devmode, as behaviour");

/* ------------------------------------------------------------------ *
 * 1. The owner, Devmode on
 * ------------------------------------------------------------------ */

{
    // This is the case the owner reported. On the server everything is already
    // correct: the preview cookie is cleared and the gate lets an owner through
    // to every restricted path. It is only the page that must stop guarding
    // itself, and "stop guarding itself" is exactly what gets asserted here.
    // The session now has to say devmode, not merely "signed in". The owner
    // is signed in for thirty days at a stretch, so the old reading meant the
    // owner's own browser could never show them the pre-launch site — and the
    // button that was supposed to switch modes could not, because it only
    // cleared the preview cookie.
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": {
            authenticated: true,
            role: "owner",
            subject: "owner",
            preview: false,
            devmode: true,
            daysLeft: 30,
        },
    });

    check("the layer asked who this is", browser.fetchCalls.includes("/api/auth/session"),
        browser.fetchCalls.join(", ") || "no calls");

    const report = browser.window.__stilledevPrelaunch.report();
    check("the owner who asked for devmode is recognised as a developer", report.developer === true, String(report.developer));
    check("the layer is not active for the owner", report.active === false, String(report.active));

    const locked = browser.documentElement.getAttribute("data-prelaunch-locked");
    check("the document is not marked locked", locked === null, String(locked));

    const veilUp = browser.documentElement.getAttribute("data-prelaunch-veil");
    check("no veil is painted over the owner", veilUp === null, String(veilUp));

    const revealInBody = browser.body.children.some(
        (child) => String(child.className).includes("prelaunch-reveal"),
    );
    check("no veil element exists in the owner's document", revealInBody === false);

    const scrollHandlers = browser.listeners.get("scroll") || [];
    check("no scroll boundary is listening for the owner", scrollHandlers.length === 0,
        `${scrollHandlers.length} listener(s)`);
}

/* ------------------------------------------------------------------ *
 * 2. The owner, public preview
 * ------------------------------------------------------------------ */

{
    // Devmode's opposite, and it must keep working: the owner asking to see
    // the site as a stranger sees it gets the stranger's layer, veil and all.
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": {
            authenticated: true,
            role: "owner",
            subject: "owner",
            preview: true,
            daysLeft: 30,
        },
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("preview is not treated as full access", report.developer === false, String(report.developer));
    check("the layer is active in preview", report.active === true, String(report.active));
    check("the document is locked in preview",
        browser.documentElement.getAttribute("data-prelaunch-locked") === "true");
}

/* ------------------------------------------------------------------ *
 * 3. An anonymous visitor
 * ------------------------------------------------------------------ */

{
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": { authenticated: false, role: null, subject: null, preview: false, daysLeft: 0 },
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("a stranger is not a developer", report.developer === false, String(report.developer));
    check("a stranger gets the layer", report.active === true, String(report.active));
    check("a stranger's document is locked",
        browser.documentElement.getAttribute("data-prelaunch-locked") === "true");

    const scrollHandlers = browser.listeners.get("scroll") || [];
    // The boundary is gone by the owner's decision: a stranger's page scrolls
    // freely, and the only scroll listener left is the standing clock hiding
    // itself — the same listener that keeps the tap suppression honest.
    check("a stranger's page listens only for its own clock",
        scrollHandlers.length === 1,
        `${scrollHandlers.length} listener(s)`);
    check("no boundary listens for the stranger",
        scrollHandlers.every((handler) => !String(handler).includes("checkBoundary")),
        "restriction happens at the click, not at the scroll");
}

/* ------------------------------------------------------------------ *
 * 4. The session endpoint is down
 * ------------------------------------------------------------------ *
 *
 * Failing to "visitor" is the safe direction for a flag that only ever removes
 * chrome, and it has to be the direction: a broken session endpoint must not
 * hand anybody the site.
 */

{
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": new Error("network"),
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("a failed session call is a visitor, not an owner", report.developer === false, String(report.developer));
    check("a failed session call still locks the page", report.active === true, String(report.active));
}

/* ------------------------------------------------------------------ *
 * 5. The release endpoint is down, but the session answers
 * ------------------------------------------------------------------ *
 *
 * The two calls are independent on purpose. If the owner's identity were only
 * known when the clock also answered, Devmode would work intermittently — and
 * an intermittent fault is worse than a consistent one.
 */

{
    const browser = await run({
        "/api/release": new Error("timeout"),
        "/api/auth/session": {
            authenticated: true,
            role: "owner",
            subject: "owner",
            preview: false,
            // The session has to say devmode as well as "signed in". Without
            // this field the layer correctly decides it is looking at a
            // visitor — which is the state the owner was stuck in, and the
            // reason the field exists.
            devmode: true,
            daysLeft: 30,
        },
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("Devmode works even when the clock does not answer",
        report.developer === true, String(report.developer));
    check("and the page is open in that state", report.active === false, String(report.active));
}

/* ------------------------------------------------------------------ *
 * 5b. The owner who has NOT asked for devmode
 * ------------------------------------------------------------------ *
 *
 * This is the case that made the feature useless. The owner is signed in for
 * thirty days at a time. Under the old rule — "signed in, therefore show
 * everything" — that meant the owner's own browser could never display the
 * pre-launch site, and the button labelled Enter Devmode could not give it
 * back, because it only cleared the preview cookie and the preview cookie was
 * never what decided this.
 *
 * So the assertion is the inverse of the one above: an owner with no devmode
 * cookie must get the visitor's page, with the lock ON and the conversation
 * hidden. If this ever fails, the owner is once again unable to see their own
 * work.
 */

{
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": {
            authenticated: true,
            role: "owner",
            subject: "owner",
            preview: false,
            devmode: false,
            daysLeft: 30,
        },
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("an owner without devmode is not treated as a developer",
        report.developer === false, String(report.developer));
    check("and the layer stays up for them", report.active === true, String(report.active));
    check("so the document is marked locked",
        browser.documentElement.getAttribute("data-prelaunch-locked") === "true",
        String(browser.documentElement.getAttribute("data-prelaunch-locked")));
}

/* ------------------------------------------------------------------ *
 * 5c. A guest with a grant, and no panel to press anything in
 * ------------------------------------------------------------------ *
 *
 * The owner hands out grant URLs. A guest who opens one holds a session token
 * and nothing else — there is no admin panel in their browser and no switch.
 * Their token IS the permission, so they keep the old reading.
 */

{
    const browser = await run({
        "/api/release": RELEASE,
        "/api/auth/session": {
            authenticated: true,
            role: "dev",
            subject: "guest@example.com",
            preview: false,
            devmode: false,
            daysLeft: 14,
        },
    });

    const report = browser.window.__stilledevPrelaunch.report();
    check("a guest holding a grant gets the full site",
        report.developer === true, String(report.developer));
    check("without needing a devmode cookie", report.active === false, String(report.active));
}

/* ------------------------------------------------------------------ *
 * 6. The moment covers the page before it moves it
 * ------------------------------------------------------------------ *
 *
 * The owner's report was "you can still see Ask me anything and the rest on
 * the phone, and sometimes on desktop". Nothing was missing: the veil arrived
 * after the return instead of before it, so the whole flight back up the page
 * happened in plain view with the work section, the chat field and the footer
 * all still legible.
 *
 * Order is the whole fix, and order is exactly what a source-level assertion
 * can pin. If these ever swap back, the fault returns exactly as it was.
 */

{
    const moment = source.slice(source.indexOf("function runMoment"));
    const at = (needle) => moment.indexOf(needle);

    check("the scrim is raised before the page is carried back",
        at("raiseScrim(") !== -1 && at("raiseScrim(") < at("glideToTop("),
        "the return must happen behind the veil, not in front of it");

    check("the date still arrives after the travel",
        at("glideToTop(") < at("revealDate("),
        "the announcement is the destination, not the journey");

    check("the moment is released last",
        at("revealDate(") < at("releaseVeil("));

    check("the scrim can be raised without the date",
        /function raiseScrim\(/.test(source),
        "otherwise covering and announcing cannot be separated");

    check("the scrim is not faded in twice on the short moment",
        source.includes('v.scrim.style.opacity !== "1"'),
        "the short moment calls revealDate directly and has no return to hide");
}

/* ------------------------------------------------------------------ *
 * 6b. The short moment is short
 * ------------------------------------------------------------------ *
 *
 * A click on a restricted link produces the short announcement. The
 * stylesheet has had a rule for it from the beginning —
 * .prelaunch-reveal[data-variant="short"] — and nothing ever set the
 * attribute, so the rule never applied and every tap produced the same
 * full-screen date as scrolling into the work section.
 */

{
    check("the short moment is labelled as one",
        /setAttribute\("data-variant", "short"\)/.test(source),
        "the stylesheet has a rule for it that was never reachable");

    check("the long moment is not",
        /removeAttribute\("data-variant"\)/.test(source),
        "otherwise the second long moment inherits the short one's sizes");

    check("the date settles rather than fading in flat",
        /transform 1500ms/.test(source) && /scale\(1\.06\)/.test(source),
        "one fade at a time reads as a slide projector");

    check("the veil is reset after every moment",
        /v\.date\.style\.transform = ""/.test(source),
        "otherwise only the first announcement animates");
}

/* ------------------------------------------------------------------ *
 * 7. The hold is real
 * ------------------------------------------------------------------ *
 *
 * lockScroll() set data-prelaunch-hold and the stylesheet had no rule for it.
 * The comment beside the line said the stylesheet used it, which is why nobody
 * looked. On iOS overflow:hidden does not stop a touch drag, so a fast flick
 * still carried the next section out from under the veil — the leak the owner
 * described twice.
 */

{
    const css = readFileSync(join(root, "assets/css/stilledev-prelaunch.css"), "utf8");

    check("the hold flag has a stylesheet rule",
        /\[data-prelaunch-hold="true"\]/.test(css),
        "a flag nobody reads is not a lock");

    check("the hold pins the body, which is what iOS needs",
        /body\s*\{[^}]*position:\s*fixed/.test(css.replace(/\n/g, " ")) ||
        /data-prelaunch-hold="true"\] body[\s\S]{0,400}?position:\s*fixed/.test(css),
        "overflow:hidden alone is advisory on iOS");

    check("the hold stops touch scrolling outright",
        /\[data-prelaunch-hold="true"\][\s\S]{0,300}?touch-action:\s*none/.test(css));

    check("the pin keeps the page at its current offset",
        /--prelaunch-hold-offset/.test(source) && /--prelaunch-hold-offset/.test(css),
        "without it the page jumps to the top as the lock engages");

    check("the offset is cleared again on release",
        /removeProperty\("--prelaunch-hold-offset"\)/.test(source));
}

/* ------------------------------------------------------------------ *
 * 8. Chrome that floats above the scene is put away
 * ------------------------------------------------------------------ *
 *
 * The chat field and the footer are real DOM at a z-index above the canvas, so
 * a scrim behind them does not cover them. They are hidden by name for the
 * length of the moment.
 */

{
    const css = readFileSync(join(root, "assets/css/stilledev-prelaunch.css"), "utf8");

    check("the footer is hidden while the moment runs",
        /data-prelaunch-(?:veil|hold)="true"[\s\S]{0,200}?\.stilledev-site-footer/.test(css) ||
        /\.stilledev-site-footer[\s\S]{0,200}?visibility:\s*hidden/.test(css));

    check("the chat field is hidden too, by structure rather than by name",
        /#Stage div:has\(> textarea\)/.test(css),
        "the engine gives it a generic class, so there is no name to use");

    // The panel is inserted with addTo:"Stage", so it sits under #Stage and not
    // under <body>. Written as `body > div:has(textarea)` this matched nothing,
    // which is the same failure mode as the hold flag itself: a rule that looks
    // right and is attached to an element that does not exist.
    check("the chat selector is anchored to the container it is actually in",
        !/body\s*>\s*div:has\(textarea\)/.test(css),
        "#Stage, not body — the engine's own addTo target");
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
