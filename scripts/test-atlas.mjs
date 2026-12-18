#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Exercise the shipped orbit-only Contact atlas without a GPU or map provider.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const rawSource = readFileSync(new URL("../assets/js/stilledev-atlas.js", import.meta.url), "utf8");
const shore=JSON.parse(readFileSync(new URL("../assets/data/shore.json",import.meta.url),"utf8"));
const coast = JSON.parse(readFileSync(new URL("../assets/data/coast.json", import.meta.url), "utf8"));
assert(!/placePinAt|selectPin|pinMode|atlas-planner|Remote project|timeDifference|data-atlas|canvas\.addEventListener\("click"/.test(rawSource),
    "The globe contains no pin, planner, city-menu or canvas click workflow");
const source = rawSource.replace("    sync();\n})();", `    globalThis.__atlas = {
        unit, project, routeTo, solarPosition, draw, sync, resize, refresh, cityCoordinates, routes,
        setCamera(turn, angle = pitch) { yaw = toYaw = drawnTurn = turn; pitch = toPitch = angle; },
        state: () => ({ yaw, pitch, toYaw, toPitch, drawnTurn, pixels,
            hold, running, started, points: points.length, sun, frame }),
        lightData: () => lightImage ? Array.from(lightImage.data) : []
    };
    sync();
})();`);

function classList(initial = []) {
    const values = new Set(initial);
    return {
        add: (...names) => names.forEach(name => values.add(name)),
        remove: (...names) => names.forEach(name => values.delete(name)),
        contains: name => values.has(name),
    };
}
function finite(...values) {
    for (const value of values) assert(Number.isFinite(value), `Canvas received a non-finite coordinate: ${value}`);
}
function makeContext(offscreen = false) {
    const ops = { fill: 0, stroke: 0, fillRect: 0, rect: 0, arc: 0, drawImage: 0, putImageData: 0, gradients: 0, text: [] };
    const gradient = () => ({ addColorStop(at, colour) { finite(at); assert.equal(typeof colour, "string"); } });
    const ctx = {
        ops,
        setTransform(...v) { finite(...v); }, clearRect(...v) { finite(...v); },
        beginPath() {}, moveTo(...v) { finite(...v); }, lineTo(...v) { finite(...v); },
        arc(...v) { finite(...v); ops.arc++; }, rect(...v) { finite(...v); ops.rect++; },
        fill() { ops.fill++; }, stroke() { ops.stroke++; },
        fillRect(...v) { finite(...v); ops.fillRect++; },
        fillText(text, ...v) { assert(text); finite(...v); ops.text.push(text); },
        save() {}, restore() {}, translate(...v) { finite(...v); }, rotate(...v) { finite(...v); },
        createRadialGradient(...v) { finite(...v); ops.gradients++; return gradient(); },
        createLinearGradient(...v) { finite(...v); ops.gradients++; return gradient(); },
        drawImage(image, ...v) { assert(image); finite(...v); ops.drawImage++; },
    };
    if (offscreen) Object.assign(ctx, {
        createImageData(width, height) {
            finite(width, height);
            return { width, height, data: new Uint8ClampedArray(width * height * 4) };
        },
        putImageData(image) { assert(image.data.some(value => value !== 0)); ops.putImageData++; }
    });
    return ctx;
}
function element(tag = "div") {
    const listeners = new Map();
    return {
        tagName: tag.toUpperCase(), textContent: "", attributes: {}, children: [],
        classList: classList(), listeners,
        addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
        dispatch(type, init = {}) {
            const event = { type, target: this, preventDefault() { this.defaultPrevented = true; }, ...init };
            for (const fn of [...(listeners.get(type) || [])]) fn(event);
            return event;
        },
        setAttribute(name, value) { this.attributes[name] = String(value); },
        getAttribute(name) { return this.attributes[name] ?? null; },
        hasAttribute(name) { return Object.hasOwn(this.attributes, name); },
        removeAttribute(name) { delete this.attributes[name]; },
    };
}

async function boot({ reduced = false, iso = "2026-12-14T15:00:00Z", width = 600, dpr = 2, contact = true } = {}) {
    const fixed = new Date(iso);
    class FixedDate extends Date {
        constructor(...args) { super(...(args.length ? args : [fixed.getTime()])); }
        static now() { return fixed.getTime(); }
    }
    let now = 1000, rafId = 0;
    const raf = new Map(), offscreenContexts = [], requests = [];
    const media = { matches: reduced, listeners: [], addEventListener(type, fn) { if (type === "change") this.listeners.push(fn); } };
    const ctx = makeContext(), canvas = element("canvas"), captures = new Set();
    Object.assign(canvas, {
        clientWidth: width, clientHeight: width, width: 0, height: 0,
        getContext: () => ctx,
        setPointerCapture(id) { captures.add(id); },
        hasPointerCapture(id) { return captures.has(id); },
        releasePointerCapture(id) { captures.delete(id); this.dispatch("lostpointercapture", { pointerId: id }); },
    });
    const turns = ["-1", "0", "1"].map(turn => Object.assign(element("button"), { dataset: { turn } }));
    const shell = element("div");
    shell.querySelectorAll = selector => selector === "button[data-turn]" ? turns : [];
    canvas.parentElement = shell;

    const fly=element("button"), dialog=element("dialog");
    const body = element("body");
    body.classList = classList(contact ? ["stilledev-contact-open"] : []);
    const html = element("html"), documentListeners = new Map();
    const document = {
        body, documentElement: html, hidden: false,
        querySelector: selector => selector === "#studio-earth" ? canvas : selector==="[data-orbit-flight]"?fly:selector==="#stilledev-conversation"?dialog:null,
        createElement(tag) {
            assert.equal(tag, "canvas", "Orbit-only atlas creates no planner DOM");
            const offscreen = element("canvas"), offCtx = makeContext(true);
            offscreenContexts.push(offCtx); offscreen.getContext = () => offCtx;
            return offscreen;
        },
        addEventListener(type, fn) { (documentListeners.get(type) || documentListeners.set(type, []).get(type)).push(fn); },
    };
    const sandbox = {
        setInterval:()=>1,clearInterval:()=>{},
        console, document, Date: FixedDate, Intl, Math, Uint8ClampedArray,
        get devicePixelRatio() { return dpr; },
        performance: { now: () => now },
        matchMedia: query => { assert.equal(query, "(prefers-reduced-motion: reduce)"); return media; },
        fetch: async url => { requests.push(String(url)); return { json: async () => url.endsWith("shore.json")?shore:coast }; },
        requestAnimationFrame(fn) { raf.set(++rafId, fn); return rafId; },
        cancelAnimationFrame(id) { raf.delete(id); },
        MutationObserver: class { observe() {} }, ResizeObserver: class { observe() {} }
    };
    vm.runInNewContext(source, sandbox, { filename: "stilledev-atlas.js" });
    await new Promise(resolve => setImmediate(resolve));
    return {
        api: sandbox.__atlas, fly, dialog, canvas, ctx, turns, body, html, document, documentListeners, media, raf, requests, offscreenContexts, captures,
        tick(ms) { now = ms; sandbox.__atlas.draw(ms); },
        advance(ms) { now += ms; const pending = [...raf.values()]; raf.clear(); pending.forEach(fn => fn(now)); },
        setReduced(value) { media.matches = value; media.listeners.forEach(fn => fn({ matches: value })); }
    };
}
const angleDelta = (a, b) => ((a - b + 540) % 360) - 180;
const pointer = (id, x, y, extra = {}) => ({ isPrimary: true, button: 0, pointerId: id, clientX: x, clientY: y, ...extra });
const close = (a, b, epsilon = 1e-8) => assert(Math.abs(a - b) < epsilon, `${a} ≠ ${b}`);

/* Orthographic projection, decorative routes and deterministic solar geometry. */
{
    const app = await boot({ reduced: true });
    const { api } = app;
    assert.equal(api.state().points, coast.length / 2);
    assert.equal(api.cityCoordinates.length, 44);
    assert.deepEqual(app.requests, ["/assets/data/coast.json","/assets/data/shore.json"]);
    for (const [lon, lat] of [[11.97, 57.7], [-74, 40.71], [103.82, 1.35], [18.07, 59.33], [45, -35]]) {
        const point = api.unit(lon, lat);
        close(Math.hypot(...point), 1);
        api.setCamera(lon, lat); app.tick(1100);
        const [x, y, z] = api.project(point);
        close(x, 0); close(y, 0); close(z, 1);
    }
    assert.equal(api.routes.length, 5);
    for (const route of api.routes) {
        assert.equal(route.length, 73);
        assert(route.every(point => point.every(Number.isFinite) && Math.hypot(...point) >= .999));
    }
    const june = api.solarPosition(new Date("2026-06-21T12:00:00Z"));
    const december = api.solarPosition(new Date("2026-12-21T12:00:00Z"));
    assert(Math.abs(june.lat - 23.44) < .3 && Math.abs(december.lat + 23.44) < .3);
    assert(Math.abs(june.lon) < 5, "Noon UTC places the subsolar point near Greenwich");
    assert(Math.abs(api.solarPosition(new Date("2026-06-21T00:00:00Z")).lon) > 170);
    assert(app.api.lightData().some((value, index) => index % 4 === 3 && value > 240), "Ocean light map is opaque on the sphere");
    const cached = app.offscreenContexts.reduce((sum, item) => sum + item.ops.putImageData, 0);
    app.tick(1142); app.tick(1184);
    assert.equal(app.offscreenContexts.reduce((sum, item) => sum + item.ops.putImageData, 0), cached,
        "An unchanged camera reuses its ocean light map");
    assert(app.ctx.ops.arc > 100 && app.ctx.ops.rect > 50 && app.ctx.ops.drawImage > 0);
    assert(app.ctx.ops.text.includes("GOTHENBURG") && !app.ctx.ops.text.some(text => /NEAR |° N|° S/.test(text)),
        "Only the standing Gothenburg label is painted");
}

/* A click/tap is inert; only deliberate pointer travel and the turn controls orbit. */
{
    const app = await boot({ reduced: true });
    const { api, canvas } = app;
    api.setCamera(2, 40); app.tick(1100);
    const snapshot = () => JSON.stringify({ ...api.state(), frame: 0, hold: null });
    for (const [x, y] of [[300, 300], [180, 250], [10, 10]]) {
        const before = snapshot(), label = canvas.getAttribute("aria-label"), ops = JSON.stringify(app.ctx.ops);
        canvas.dispatch("pointerdown", pointer(7, x, y));
        canvas.dispatch("pointerup", pointer(7, x, y));
        canvas.dispatch("click", pointer(7, x, y));
        assert.equal(snapshot(), before, "A plain click changes no camera, route or UI state");
        assert.equal(api.state().hold, null);
        assert.equal(canvas.getAttribute("aria-label"), label);
        assert.equal(JSON.stringify(app.ctx.ops), ops, "A plain click does not even schedule a menu/result redraw");
    }
    assert.equal(app.requests.length, 2);
    assert(!canvas.listeners.has("click"));
    assert.deepEqual([...app.documentListeners.keys()], ["visibilitychange"], "No Escape/pin handler remains on document");

    canvas.dispatch("pointerdown", pointer(8, 300, 300));
    assert(api.state().hold && app.captures.has(8));
    canvas.dispatch("pointermove", pointer(8, 345, 322));
    assert(api.state().toYaw < 2 && api.state().toPitch > 40, "Dragging orbits both axes");
    canvas.dispatch("pointerup", pointer(8, 345, 322));
    assert.equal(api.state().hold, null);
    assert(!app.captures.has(8));
    const turned = api.state().toYaw;

    canvas.dispatch("pointerdown", pointer(9, 300, 300));
    canvas.dispatch("pointermove", pointer(9, 300, -900));
    assert.equal(api.state().toPitch, -74, "Pitch remains clamped at the north pole");
    canvas.dispatch("pointercancel", { pointerId: 9 });
    assert.equal(api.state().hold, null);

    app.turns[0].dispatch("click");
    close(api.state().toYaw, turned - 28);
    app.turns[2].dispatch("click");
    close(api.state().toYaw, turned);
    app.turns[1].dispatch("click");
    close(angleDelta(api.state().toYaw, 2), 0); close(api.state().toPitch, 40);

    canvas.dispatch("pointerdown", pointer(10, 300, 300, { button: 2 }));
    assert.equal(api.state().hold, null, "Secondary mouse buttons are ignored");
    canvas.dispatch("pointerdown", pointer(11, 300, 300, { isPrimary: false }));
    assert.equal(api.state().hold, null, "Secondary pointers are ignored");
    app.html.setAttribute("data-prelaunch-veil", "true");
    canvas.dispatch("pointerdown", pointer(12, 300, 300));
    assert.equal(api.state().hold, null, "The globe never begins a gesture beneath the veil");
}

/* Bounded DPR, reduced motion and every visibility/interaction gate. */
{
    const app = await boot({ reduced: true, iso: "2026-07-14T12:00:00Z", width: 900, dpr: 3 });
    const { api } = app;
    assert.equal(api.state().pixels, 840, "Canvas backing store is capped at 840px");
    assert.equal(app.raf.size, 0, "Reduced motion schedules no perpetual frame loop");
    const turn = api.state().drawnTurn;
    app.tick(4000);
    assert.equal(api.state().drawnTurn, turn, "No idle sway under reduced motion");
    app.turns[2].dispatch("click");
    close(api.state().drawnTurn, turn + 28, 1e-6);

    app.setReduced(false);
    assert.equal(app.raf.size, 1, "Opting back into motion starts one loop");
    app.body.classList.remove("stilledev-contact-open"); api.sync();
    assert(!api.state().running && app.raf.size === 0, "Hidden Contact cancels animation work");
    app.body.classList.add("stilledev-contact-open"); api.sync();
    assert.equal(app.requests.length, 2, "Reopening Contact reuses the coastline fetch");
    app.body.classList.add("stilledev-policy-open"); api.sync();
    assert(!api.state().running && app.raf.size === 0, "Legal/policy reading pauses the globe");
    app.body.classList.remove("stilledev-policy-open"); api.sync();
    assert(api.state().running);
    app.html.setAttribute("data-prelaunch-veil", "true"); api.sync();
    assert(!api.state().running && app.raf.size === 0, "The development veil pauses the globe");
    app.html.removeAttribute("data-prelaunch-veil"); api.sync();
    app.document.hidden = true; api.sync();
    assert(!api.state().running && app.raf.size === 0, "A background tab pauses the globe");
}

console.log("Contact atlas projection, inert clicks, orbit controls, solar lighting and motion budgets passed.");

{
    const app=await boot();
    app.advance(2500);
    app.advance(2300);
    assert.equal(app.raf.size,0,"The idle globe stops drawing after arrival");
    app.turns[1].dispatch("click");
    assert.equal(app.raf.size,1,"Interaction wakes one frame loop");
    app.fly.dispatch("click");
    app.advance(3300);
    assert(Math.abs(app.api.state().yaw-182)<1);
    app.advance(3300);
    close(angleDelta(app.api.state().yaw,2),0);
    close(app.api.state().pitch,40);
    app.fly.dispatch("click");
    app.advance(900);
    app.fly.dispatch("click");
    const paused=app.api.state().yaw;
    app.advance(300);
    close(paused,app.api.state().yaw);
    app.dialog.open=true;app.api.sync();
    assert.equal(app.raf.size,0,"The Ask dialog suspends the orbit");
}
