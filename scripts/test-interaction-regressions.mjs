#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Run the real engine Interaction, WorkItem dispatch and prelaunch shield
// through the browser event order that used to reopen the black screen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const bundle = readFileSync(new URL("../assets/js/app.1780406240914.js", import.meta.url), "utf8");
const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const prelaunch = readFileSync(new URL("../assets/js/stilledev-prelaunch.js", import.meta.url), "utf8")
    .replace("    window.__stilledevPrelaunch.destroy = destroy;", `    window.__stilledevPrelaunch.__test = {
        state: () => ({ active: state.active, running: state.running, cooldown: state.cooldown, gateReturn: Boolean(gateReturn) })
    };
    window.__stilledevPrelaunch.destroy = destroy;`);

function sliceInteraction(source) {
    const start = source.indexOf("Class((function Interaction");
    const end = source.indexOf("Class((function Mouse", start);
    assert(start >= 0 && end > start, "Shipped Interaction class is present");
    return source.slice(start, end).trim().replace(/,$/, "");
}
function sliceWorkClick(source) {
    const work = source.indexOf("Class((function WorkItem");
    const start = source.indexOf("(function onClick(e){", work);
    const end = source.indexOf("}),{url:", start);
    assert(work >= 0 && start >= 0 && end > start, "Shipped WorkItem onClick is present");
    return source.slice(start, end + 2);
}
function sliceNativeGuard(source) {
    const match = source.match(/<script>\s*(\(function \(\) \{\s*\/\/ Keep native taps[\s\S]*?\}\)\(\);)\s*<\/script>/);
    assert(match, "Early native-touch guard is present");
    return match[1];
}

class TestEvent {
    constructor(type, init = {}) {
        this.type = type; this.bubbles = Boolean(init.bubbles); this.cancelable = Boolean(init.cancelable);
        this.detail = init.detail || 0; this.defaultPrevented = false; this.target = null; this.currentTarget = null;
        this._stop = false; this._immediate = false;
    }
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
    stopPropagation() { this._stop = true; }
    stopImmediatePropagation() { this._immediate = this._stop = true; }
}
function eventTarget(node) {
    const listeners = new Map();
    return {
        addEventListener(type, fn, options) {
            const capture = options === true || Boolean(options?.capture);
            (listeners.get(type) || listeners.set(type, []).get(type)).push({ fn, capture });
        },
        removeEventListener(type, fn, options) {
            const capture = options === true || Boolean(options?.capture);
            listeners.set(type, (listeners.get(type) || []).filter(item => item.fn !== fn || item.capture !== capture));
        },
        _invoke(event, capture) {
            for (const item of [...(listeners.get(event.type) || [])]) {
                if (item.capture !== capture) continue;
                item.fn.call(node, event);
                if (event._immediate) break;
            }
        }
    };
}
function classes(element) {
    const set = new Set();
    return {
        add: (...names) => names.forEach(name => set.add(name)),
        remove: (...names) => names.forEach(name => set.delete(name)),
        contains: name => set.has(name),
        _set(value) { set.clear(); String(value || "").split(/\s+/).filter(Boolean).forEach(name => set.add(name)); },
        _text: () => [...set].join(" ")
    };
}
function matchesOne(element, selector) {
    if (!element || element.nodeType !== 1) return false;
    const compact = selector.trim();
    const tokens = compact.match(/^[a-z][a-z0-9]*|#[\w-]+|\.[\w-]+|\[[\w-]+(?:="[^"]*")?\]/gi) || [];
    if (!tokens.length) return false;
    return tokens.every(token => {
        if (token.startsWith(".")) return element.classList.contains(token.slice(1));
        if (token.startsWith("#")) return element.getAttribute("id") === token.slice(1);
        if (token.startsWith("[")) {
            const [, name, value] = token.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
            return element.hasAttribute(name) && (value === undefined || element.getAttribute(name) === value);
        }
        return element.tagName === token.toUpperCase();
    });
}
function matches(element, selector) {
    return selector.split(",").some(part => matchesOne(element, part));
}
function descendants(node, includeSelf = true) {
    if (!node || node.nodeType === 9) return descendants(node.documentElement, true);
    const found = includeSelf && node.nodeType === 1 ? [node] : [];
    for (const child of node.children || []) found.push(...descendants(child, true));
    return found;
}

async function boot() {
    let now = 1000, timerId = 0, hitTarget = null;
    const timers = new Map(), deferred = [], engineEvents = [], historyCalls = [], realNavigations = [];
    const BASE = Date.parse("2026-12-14T12:00:00Z");
    class FixedDate extends Date {
        constructor(...args) { super(...(args.length ? args : [BASE + now])); }
        static now() { return BASE + now; }
    }
    const document = Object.assign(eventTarget(null), {
        nodeType: 9, readyState: "complete", hidden: false, visibilityState: "visible", title: "Stilledev",
        activeElement: null, documentElement: null, body: null, scrollingElement: null,
        createElement(tag) { return makeElement(tag); },
        elementFromPoint() {
            const veil = this.querySelector(".prelaunch-reveal");
            if (veil && !veil.hasAttribute("hidden")) return veil;
            return hitTarget;
        },
        querySelector(selector) { return descendants(this).find(node => matches(node, selector)) || null; },
        querySelectorAll(selector) { return descendants(this).filter(node => matches(node, selector)); },
        getElementById(id) { return this.querySelector("#" + id); },
    });
    function makeElement(tag, initial = {}) {
        const element = Object.assign(eventTarget(null), {
            nodeType: 1, tagName: tag.toUpperCase(), parentNode: null, children: [], attributes: {},
            style: {
                setProperty(name, value) { this[name] = String(value); },
                removeProperty(name) { delete this[name]; }
            },
            scrollTop: 0, scrollHeight: 844, clientHeight: 844, offsetWidth: 100, tabIndex: 0,
            _ownText: "", _innerHTML: "", disabled: false,
            appendChild(child) {
                if (child.parentNode) child.parentNode.removeChild(child);
                child.parentNode = this; this.children.push(child); return child;
            },
            removeChild(child) { this.children = this.children.filter(item => item !== child); child.parentNode = null; return child; },
            setAttribute(name, value) {
                this.attributes[name] = String(value);
                if (name === "class") this.classList._set(value);
            },
            getAttribute(name) { return this.attributes[name] ?? null; },
            hasAttribute(name) { return Object.hasOwn(this.attributes, name); },
            removeAttribute(name) { delete this.attributes[name]; },
            matches(selector) { return matches(this, selector); },
            closest(selector) { for (let node = this; node && node.nodeType === 1; node = node.parentNode) if (matches(node, selector)) return node; return null; },
            querySelector(selector) { return descendants(this, false).find(node => matches(node, selector)) || null; },
            querySelectorAll(selector) { return descendants(this, false).filter(node => matches(node, selector)); },
            getBoundingClientRect() { return { top: 0, left: 0, bottom: 844, right: 390, width: 390, height: 844 }; },
            focus() { document.activeElement = this; },
        });
        Object.defineProperties(element, {
            className: { get() { return this.classList._text(); }, set(value) { this.classList._set(value); } },
            textContent: {
                get() { return this._ownText + this.children.map(child => child.textContent).join(""); },
                set(value) { this._ownText = String(value ?? ""); this.children = []; }
            },
            innerText: { get() { return this.textContent; }, set(value) { this.textContent = value; } },
            innerHTML: {
                get() { return this._innerHTML; },
                set(html) {
                    this._innerHTML = String(html); this.children = []; this._ownText = "";
                    const stack = [this], tokens = /<\/?[a-z][^>]*>|[^<]+/gi;
                    for (const match of String(html).matchAll(tokens)) {
                        const token = match[0];
                        if (!token.startsWith("<")) { stack.at(-1)._ownText += token; continue; }
                        if (token.startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
                        const parsed = token.match(/^<([a-z0-9]+)([^>]*)>$/i);
                        if (!parsed) continue;
                        const child = makeElement(parsed[1]);
                        for (const attr of parsed[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) child.setAttribute(attr[1], attr[2] ?? "");
                        stack.at(-1).appendChild(child);
                        if (!/^<(area|br|img|input|meta|link)\b/i.test(token)) stack.push(child);
                    }
                }
            },
            isConnected: { get() { for (let node = this; node; node = node.parentNode) if (node === document.documentElement) return true; return false; } }
        });
        element.classList = classes(element);
        Object.assign(element, initial);
        if (tag.toLowerCase() === "iframe") element.contentWindow = { location: { href: "" } };
        return element;
    }

    const html = makeElement("html"), body = makeElement("body");
    document.documentElement = document.scrollingElement = html; document.body = body; document.activeElement = body;
    html.appendChild(body);
    const stage = makeElement("div"); stage.setAttribute("id", "Stage");
    const fx = makeElement("div", { scrollHeight: 6400 }); fx.className = "FXScroll";
    const sceneCanvas = makeElement("canvas"); sceneCanvas.setAttribute("data-project", "stilledev");
    stage.appendChild(sceneCanvas); stage.appendChild(fx); body.appendChild(stage);
    for (let i = 0; i < 6; i++) fx.appendChild(makeElement("div", { className: "scrollElement" }));
    const atlas = makeElement("div", { className: "studio-atlas" });
    const earth = makeElement("canvas"); earth.setAttribute("id", "studio-earth"); atlas.appendChild(earth); body.appendChild(atlas);
    hitTarget = sceneCanvas;

    const realLocation = {
        origin: "https://www.stilledev.se", protocol: "https:", host: "www.stilledev.se", hostname: "www.stilledev.se",
        port: "", pathname: "/work", search: "", hash: "", href: "https://www.stilledev.se/work", ancestorOrigins: [],
        assign(value) { realNavigations.push(["assign", String(value)]); },
        replace(value) { realNavigations.push(["replace", String(value)]); },
        reload() { realNavigations.push(["reload"]); }, toString() { return this.href; }
    };
    function setPath(path) {
        const url = new URL(path, realLocation.origin);
        realLocation.pathname = url.pathname; realLocation.search = url.search; realLocation.hash = url.hash; realLocation.href = url.href;
    }
    function historyWrite(path) {
        historyCalls.push(String(path)); setPath(path);
    }
    const window = {
        document, window: null, self: null, console, Date: FixedDate, URL, URLSearchParams, Promise, Event: TestEvent,
        location: realLocation, navigator: { userAgent: "interaction-regression" }, innerWidth: 390, innerHeight: 844,
        history: { pushState(_s, _t, url) { historyWrite(url); }, replaceState(_s, _t, url) { historyWrite(url); } },
        sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
        localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
        getComputedStyle(node) { return { overflowY: node === fx ? "auto" : "visible", overflow: "", opacity: "1", position: "relative" }; },
        setTimeout(fn, ms = 0) { const id = ++timerId; timers.set(id, { fn, at: now + Number(ms) }); return id; },
        clearTimeout(id) { timers.delete(id); }, setInterval() { return ++timerId; }, clearInterval() {},
        requestAnimationFrame(fn) { deferred.push(fn); return deferred.length; }, cancelAnimationFrame() {},
        fetch() { return new Promise(() => {}); }, // Compiled-in visitor state applies synchronously.
        MutationObserver: class { observe() {} disconnect() {} },
        CMS_DATA: { projects: [{ perma: "stilledev", name: "Stilledev." }] },
        __stilledevTrace: []
    };
    window.window = window.self = window;
    Object.assign(window, eventTarget(window));
    window.dispatchEvent = function (event) { event.target = window; dispatch(window, event); return !event.defaultPrevented; };

    function dispatch(target, event) {
        event.target ||= target;
        const ancestry = [];
        for (let node = target === document || target === window ? null : target.parentNode; node; node = node.parentNode) ancestry.push(node);
        const path = [window, document, ...ancestry.reverse()];
        if (target !== window && target !== document) path.push(target);
        else if (target === document) path.splice(1, 1);
        const capturePath = target === window ? [window] : path.slice(0, -1);
        for (const node of capturePath) {
            event.currentTarget = node; node._invoke(event, true);
            if (event._stop) return !event.defaultPrevented;
        }
        if (target !== window) {
            event.currentTarget = target; target._invoke(event, true);
            if (!event._immediate) target._invoke(event, false);
            if (event._stop || !event.bubbles) return !event.defaultPrevented;
        }
        if (target !== window && target !== document && event.bubbles) {
            for (const node of ancestry.concat([document, window])) {
                event.currentTarget = node; node._invoke(event, false);
                if (event._stop) break;
            }
        } else if (target === document && event.bubbles) {
            event.currentTarget = window; window._invoke(event, false);
        }
        return !event.defaultPrevented;
    }
    function fire(target, type, init = {}) {
        const event = new TestEvent(type, { bubbles: true, cancelable: true, ...init });
        event.target = target;
        Object.assign(event, init);
        return dispatch(target, event);
    }

    vm.createContext(window);
    vm.runInContext("Array.prototype.remove = function (value) { const i = this.indexOf(value); if (i >= 0) this.splice(i, 1); };", window);
    vm.runInContext(sliceNativeGuard(home), window);
    vm.runInContext(prelaunch, window, { filename: "stilledev-prelaunch.js" });
    assert.equal(window.__stilledevPrelaunch.report().active, true, "Compiled-in prelaunch state applied");

    const Render = { TIME: now, start() {}, stop() {} };
    const Device = { mobile: false, touchCapable: false };
    const Stage = {};
    class HydraObject {}
    class ObjectPool { constructor(Type) { this.Type = Type; } get() { return new this.Type(); } put() {} }
    function Events() {
        this.events = { fire: (type, event) => { engineEvents.push(type); if (type === window.Interaction.CLICK) window.__workClick(event); } };
    }
    function Inherit(instance, Base) { if (Base === Events) Events.call(instance); }
    const __window = {
        bind(type, callback) {
            const mapped = { touchstart: "mousedown", touchmove: "mousemove", touchend: "mouseup" }[type] || type;
            window.addEventListener(mapped, event => {
                // The relevant guard from the shipped $.fn.bind wrapper.
                if (window.StilledevConversation?.blocksScene(event) ||
                    event.target?.closest?.(".studio-atlas, #stilledev-policy-reader, .stilledev-policy-open .cookie-panel")) return;
                event.x = event.clientX ?? 0; event.y = event.clientY ?? 0;
                if (mapped === "mousedown") event.preventDefault();
                callback(event);
            }, { capture: true, passive: false });
        }
    };
    const workItem = {
        __distToCamera: 10, data: { perma: "stilledev" },
        get(key) { if (key === "ChatDOM/isFocused") return false; if (key === "ChatDOM/lastClick") return 0; return false; },
        findParent() { return { scrollProgress: .2 }; },
        navigate(path) { window.history.pushState(null, "", "/" + path); }
    };
    Object.assign(window, {
        Render, Device, Stage, HydraObject, ObjectPool, Events, Inherit, __window,
        Mobile: { ScreenLock: null }, Namespace() {}, Hydra: { ready(fn) { Promise.resolve().then(fn); } },
        Class(ctor, initialise) { window.Interaction = ctor; if (initialise) initialise(); return ctor; },
        defer(fn) { if (fn) deferred.push(fn); return Promise.resolve(); },
        performance: { now: () => now },
        _this: workItem, contact: false
    });
    assert(bundle.includes('e.target?.closest?.(".studio-atlas, #stilledev-policy-reader, .stilledev-policy-open .cookie-panel")'),
        "Hydra's real input wrapper exempts Contact's atlas");
    vm.runInContext(sliceInteraction(bundle), window, { filename: "Interaction.bundle.js" });
    window.__workClick = vm.runInContext(sliceWorkClick(bundle), window, { filename: "WorkItem.onClick.js" });
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    const interaction = new window.Interaction(__window);
    assert(interaction, "Real Interaction instance initialised");
    // Positive control: this harness really delivers the engine's START,
    // CLICK and END. Otherwise a disconnected listener could pass every
    // "no click leaked" assertion below by doing nothing at all.
    const openControl = makeElement("button"); body.appendChild(openControl); hitTarget = openControl;
    fire(openControl, "mousedown", { clientX: 10, clientY: 10, button: 0 });
    fire(openControl, "mouseup", { clientX: 10, clientY: 10, button: 0 });
    assert.deepEqual(engineEvents, ["interaction_start", "interaction_click", "interaction_end"]);
    engineEvents.length = 0; deferred.length = 0; hitTarget = sceneCanvas;

    function advance(ms) {
        now += ms; Render.TIME = now;
        for (const [id, timer] of [...timers]) {
            if (timer.at > now) continue;
            timers.delete(id); timer.fn();
        }
    }
    function flushDeferred() { const queue = deferred.splice(0); queue.forEach(fn => fn(now)); return queue.length; }
    function gesture(x = 180, y = 300, { queueTail = false } = {}) {
        for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
            const target = document.elementFromPoint(x, y);
            fire(target, type, { clientX: x, clientY: y, button: 0, isPrimary: true, pointerId: 1, detail: 1 });
            if (queueTail && type === "mouseup") window.__workClick({ type: "interaction_click" });
        }
        fire(document.elementFromPoint(x, y), "click", { clientX: x, clientY: y, button: 0, detail: 1 });
    }
    return {
        window, document, html, body, sceneCanvas, earth, interaction, engineEvents, historyCalls, realNavigations,
        setHit(node) { hitTarget = node; }, setPath, advance, flushDeferred, fire, gesture,
        veil: () => document.querySelector(".prelaunch-reveal"),
        state: () => window.__stilledevPrelaunch.__test.state()
    };
}

const app = await boot();
const clickCount = () => app.engineEvents.filter(type => type === "interaction_click").length;

// 1. A project tap raises the exact black development screen. Its following
// compatibility mouseup belongs to the veil and cannot emit Interaction.CLICK.
app.gesture();
assert(app.state().running && app.state().gateReturn, "Project tap opens the gate in place");
assert(app.html.hasAttribute("data-prelaunch-veil"));
assert.equal(clickCount(), 0, "The opening gesture never reaches the 3D tile's mouseup click");
assert.equal(app.veil().querySelector(".prelaunch-reveal-devlead").textContent, "This website is in development mode.");
assert.match(app.veil().querySelector("[data-veil-release-line]").textContent, /The release is set to 01-01-27\./);
assert.equal(app.veil().querySelector(".prelaunch-reveal-devhint").textContent, "Click anywhere to close.");
assert.equal(app.flushDeferred(), 0, "No project-open callback was queued by the opening tap");
app.advance(1000);
assert(app.state().running, "The black screen never closes on a timer");

// 2. Dismiss after the 350ms anti-tail window. pointerdown must not reveal the
// scene early; down/up/click all belong to the overlay. A previously queued
// real WorkItem callback runs afterwards and must be consumed by the cooldown.
app.advance(500);
app.gesture(180, 300, { queueTail: true });
assert(!app.state().running && !app.html.hasAttribute("data-prelaunch-veil"), "Trailing click consumes and dismisses the gesture");
assert.equal(clickCount(), 0, "Dismissal mouse down/up emits no scene click");
assert(app.state().cooldown, "Dismissal opens a short stale-event cooldown");
assert.equal(app.flushDeferred(), 1, "The real deferred WorkItem callback ran");
assert(!app.state().running && !app.html.hasAttribute("data-prelaunch-veil"), "Deferred project-open cannot reopen the dismissed screen");
app.window.history.pushState(null, "", "/work/stilledev");
assert.equal(app.window.location.pathname, "/work", "Deferred history navigation is rejected during the same cooldown");
assert.equal(app.historyCalls.length, 0);
assert.equal(app.realNavigations.length, 0);

// 3. Cooldown is not a lockout: a deliberate fresh press after it opens the
// same screen again, and Escape remains an accessible exit.
app.advance(450);
assert(!app.state().cooldown);
app.gesture();
assert(app.state().running && app.html.hasAttribute("data-prelaunch-veil"), "A deliberate second click still opens the gate");
app.fire(app.document, "keydown", { key: "Escape" });
assert(!app.state().running && !app.html.hasAttribute("data-prelaunch-veil"));

// 4. The non-link announcement has no gateReturn helper. It too must stay up
// on pointerdown/up and close only on the trailing click.
app.advance(450); app.setPath("/");
const restricted = app.document.createElement("a"); restricted.setAttribute("href", "/private-studio");
app.body.appendChild(restricted);
app.fire(restricted, "click", { button: 0 });
assert(app.state().running && !app.state().gateReturn);
app.advance(500);
app.fire(app.veil(), "pointerdown", { clientX: 100, clientY: 100, button: 0, detail: 1 });
assert(app.state().running && app.html.hasAttribute("data-prelaunch-veil"), "pointerdown is consumed without uncovering the scene");
app.fire(app.document.elementFromPoint(), "mousedown", { clientX: 100, clientY: 100, button: 0 });
app.fire(app.veil(), "pointerup", { clientX: 100, clientY: 100, button: 0, detail: 1 });
assert(app.state().running, "pointerup is still owned by the dialog");
app.fire(app.document.elementFromPoint(), "mouseup", { clientX: 100, clientY: 100, button: 0 });
app.fire(app.document.elementFromPoint(), "click", { clientX: 100, clientY: 100, button: 0, detail: 1 });
assert(!app.state().running && !app.html.hasAttribute("data-prelaunch-veil"));
assert.equal(clickCount(), 0);

// 5. Contact's canvas is not the WebGL Stage: prelaunch lets pointer events
// through and the engine's native-control guard leaves the gesture alone.
app.advance(450); app.setHit(app.earth);
let atlasDown = 0, atlasUp = 0;
app.earth.addEventListener("pointerdown", () => atlasDown++);
app.earth.addEventListener("pointerup", () => atlasUp++);
const sceneEventsBefore = app.engineEvents.length;
app.gesture(220, 220);
assert.equal(atlasDown, 1); assert.equal(atlasUp, 1);
assert.equal(app.engineEvents.length, sceneEventsBefore, "Atlas mouse input never becomes a Stage gesture");
assert(!app.state().running, "A globe pin never opens the development screen");
assert(home.includes('".contact-directory, .studio-atlas, .stilledev-site-footer'), "Early touch guard exempts the atlas too");

console.log("Overlay gesture consumption, deferred WorkItem guard and atlas event isolation passed.");
