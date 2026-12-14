#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Exercise the shipped Contact atlas without a GPU or network map provider.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const rawSource = readFileSync(new URL("../assets/js/stilledev-atlas.js", import.meta.url), "utf8");
const coast = JSON.parse(readFileSync(new URL("../assets/data/coast.json", import.meta.url), "utf8"));
const source = rawSource
    .replaceAll("line(pin.path, 0, count); ctx.stroke();", "line(pin.path, 0, count); globalThis.__pinStrokeCounts.push(count); ctx.stroke();")
    .replace("    sync();\n})();", `    globalThis.__atlas = {
        unit, project, unproject, distanceKm, routeTo, solarPosition, findCity,
        timeDifference, describeDifference, coordinateAt, placePinAt, selectPin,
        draw, sync, resize, refresh, cities,
        setCamera(turn, angle = pitch) { yaw = toYaw = drawnTurn = turn; pitch = toPitch = angle; sway = 0; },
        state: () => ({ yaw, pitch, toYaw, toPitch, drawnTurn, sway, pixels, pin, pinMode,
            dragged, hold, running, started, points: points.length, sun, frame }),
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
        toggle(name, force) {
            const next = force === undefined ? !values.has(name) : Boolean(force);
            if (next) values.add(name); else values.delete(name);
            return next;
        }
    };
}
function finite(...values) {
    for (const value of values) assert(Number.isFinite(value), `Canvas received a non-finite coordinate: ${value}`);
}
function makeContext(offscreen = false) {
    const ops = { fill: 0, stroke: 0, fillRect: 0, rect: 0, arc: 0, drawImage: 0, putImageData: 0, gradients: 0 };
    const gradient = () => ({ addColorStop(at, colour) { finite(at); assert.equal(typeof colour, "string"); } });
    const ctx = {
        ops,
        setTransform(...v) { finite(...v); }, clearRect(...v) { finite(...v); },
        beginPath() {}, moveTo(...v) { finite(...v); }, lineTo(...v) { finite(...v); },
        arc(...v) { finite(...v); ops.arc++; }, rect(...v) { finite(...v); ops.rect++; },
        fill() { ops.fill++; }, stroke() { ops.stroke++; },
        fillRect(...v) { finite(...v); ops.fillRect++; }, fillText(text, ...v) { assert(text); finite(...v); },
        save() {}, restore() {}, translate(...v) { finite(...v); }, rotate(...v) { finite(...v); }, setLineDash() {},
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
        tagName: tag.toUpperCase(), textContent: "", innerHTML: "", value: "", hidden: false,
        href: "", open: false, disabled: false, attributes: {}, children: [], focusCount: 0,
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
        focus() { this.focusCount++; },
        append(child) { this.children.push(child); },
    };
}

async function boot({ reduced = false, iso = "2026-12-14T15:00:00Z", width = 600, dpr = 2, contact = true } = {}) {
    const fixed = new Date(iso);
    class FixedDate extends Date {
        constructor(...args) { super(...(args.length ? args : [fixed.getTime()])); }
        static now() { return fixed.getTime(); }
    }
    let now = 1000, rafId = 0, dprNow = dpr;
    const raf = new Map(), offscreenContexts = [], requests = [];
    const media = { matches: reduced, listeners: [], addEventListener(type, fn) { if (type === "change") this.listeners.push(fn); } };
    const ctx = makeContext();
    const canvas = element("canvas");
    const captures = new Set();
    Object.assign(canvas, {
        clientWidth: width, clientHeight: width, width: 0, height: 0,
        getContext: () => ctx,
        getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; },
        setPointerCapture(id) { captures.add(id); },
        hasPointerCapture(id) { return captures.has(id); },
        releasePointerCapture(id) { captures.delete(id); this.dispatch("lostpointercapture", { pointerId: id }); },
    });
    const nodes = {
        planner: element("details"), summary: element("summary"), input: element("input"),
        result: element("output"), brief: element("a"), clear: element("button"),
        pinButton: element("button"), list: element("datalist")
    };
    const turns = ["-1", "0", "1"].map(turn => Object.assign(element("button"), { dataset: { turn } }));
    const shell = element("div");
    shell.querySelector = selector => ({
        "#atlas-planner": nodes.planner, "[data-atlas-summary]": nodes.summary, "#atlas-city": nodes.input,
        "[data-atlas-result]": nodes.result, "[data-atlas-brief]": nodes.brief,
        "[data-atlas-clear]": nodes.clear, "[data-pin-mode]": nodes.pinButton, "#atlas-cities": nodes.list
    })[selector] || null;
    shell.querySelectorAll = selector => selector === "button[data-turn]" ? turns : [];
    canvas.parentElement = shell;

    const body = element("body");
    body.classList = classList(contact ? ["stilledev-contact-open"] : []);
    const html = element("html");
    const documentListeners = new Map();
    const document = {
        body, documentElement: html, hidden: false,
        querySelector: selector => selector === "#studio-earth" ? canvas : null,
        createElement(tag) {
            if (tag !== "canvas") return element(tag);
            const offscreen = element("canvas"), offCtx = makeContext(true);
            offscreenContexts.push(offCtx); offscreen.getContext = () => offCtx;
            return offscreen;
        },
        createDocumentFragment: () => ({ children: [], append(child) { this.children.push(child); } }),
        addEventListener(type, fn) { (documentListeners.get(type) || documentListeners.set(type, []).get(type)).push(fn); },
        dispatch(type, init = {}) { for (const fn of [...(documentListeners.get(type) || [])]) fn({ type, ...init }); }
    };
    const sandbox = {
        console, document, Date: FixedDate, Intl, URLSearchParams, Math, Uint8ClampedArray,
        __pinStrokeCounts: [],
        get devicePixelRatio() { return dprNow; },
        performance: { now: () => now },
        matchMedia: query => { assert.equal(query, "(prefers-reduced-motion: reduce)"); return media; },
        fetch: async url => { requests.push(String(url)); return { json: async () => coast }; },
        requestAnimationFrame(fn) { raf.set(++rafId, fn); return rafId; },
        cancelAnimationFrame(id) { raf.delete(id); },
        MutationObserver: class { observe() {} }, ResizeObserver: class { observe() {} }
    };
    vm.runInNewContext(source, sandbox, { filename: "stilledev-atlas.js" });
    await new Promise(resolve => setImmediate(resolve));
    const api = sandbox.__atlas;
    return {
        api, canvas, ctx, nodes, turns, body, html, document, media, raf, requests, offscreenContexts,
        pinStrokes: sandbox.__pinStrokeCounts,
        tick(ms) { now = ms; api.draw(ms); },
        advance(ms) { now += ms; const pending = [...raf.values()]; raf.clear(); pending.forEach(fn => fn(now)); },
        setDPR(value) { dprNow = value; },
        setReduced(value) { media.matches = value; media.listeners.forEach(fn => fn({ matches: value })); }
    };
}
const angleDelta = (a, b) => ((a - b + 540) % 360) - 180;
const pointer = (id, x, y, extra = {}) => ({ isPrimary: true, button: 0, pointerId: id, clientX: x, clientY: y, ...extra });

/* Projection, solar geometry and the offline gazetteer. */
{
    const app = await boot({ reduced: true });
    const { api } = app;
    assert.equal(api.state().points, coast.length / 2);
    assert.equal(api.cities.length, 44);
    assert.deepEqual(app.requests, ["/assets/data/coast.json"]);
    for (const [yaw, pitch] of [[2, 40], [-74, 32], [139.7, 20], [45, -35]]) {
        api.setCamera(yaw, pitch); app.tick(1100);
        for (const [lon, lat] of [[11.97, 57.7], [-74, 40.71], [103.82, 1.35], [18.07, 59.33]]) {
            const [x, y, z] = api.project(api.unit(lon, lat));
            if (z < .05) continue;
            const found = api.unproject(x, y);
            assert(found, "A visible surface point must inverse-project");
            assert(Math.abs(angleDelta(found[0], lon)) < 1e-8);
            assert(Math.abs(found[1] - lat) < 1e-8);
        }
    }
    assert.equal(api.unproject(1.1, 0), null, "Space outside the sphere is not a coordinate");
    assert.equal(Math.round(api.distanceKm(11.97, 57.7)), 0);
    assert(Math.abs(api.distanceKm(18.07, 59.33) - 397) < 8, "Gothenburg–Stockholm great-circle distance");
    assert.equal(api.findCity("göteborg").id, "gothenburg");
    assert.equal(api.findCity("Västerås, Sweden").id, "vasteras");
    assert.equal(api.timeDifference("Australia/Sydney"), 10, "January DST is calculated from IANA zones");
    const june = api.solarPosition(new Date("2026-06-21T12:00:00Z"));
    const december = api.solarPosition(new Date("2026-12-21T12:00:00Z"));
    assert(Math.abs(june.lat - 23.44) < .3 && Math.abs(december.lat + 23.44) < .3);
    assert(Math.abs(june.lon) < 5, "Noon UTC places the subsolar point near the Greenwich meridian");
    assert(Math.abs(api.solarPosition(new Date("2026-06-21T00:00:00Z")).lon) > 170);
    assert(api.lightData().some((value, index) => index % 4 === 3 && value > 240), "The physical ocean light map is opaque on the sphere");
    const cached = app.offscreenContexts.reduce((sum, item) => sum + item.ops.putImageData, 0);
    app.tick(1142); app.tick(1184);
    assert.equal(app.offscreenContexts.reduce((sum, item) => sum + item.ops.putImageData, 0), cached,
        "Reduced/identical camera light does not repaint its pixel map");
    assert(app.ctx.ops.arc > 100 && app.ctx.ops.rect > 50 && app.ctx.ops.drawImage > 0, "Atmosphere, cities, star field and ocean all render");
}

/* A plain tap places a pin; jitter is still a tap; a drag only orbits. */
{
    const app = await boot();
    const { api, canvas, nodes } = app;
    api.setCamera(2, 40); app.tick(1100);
    const [px, py] = api.project(api.unit(13.4, 52.52));
    const x = (px * .397 + .5) * canvas.clientWidth, y = (py * .397 + .5) * canvas.clientHeight;
    const beforeYaw = api.state().yaw;
    canvas.dispatch("pointerdown", pointer(7, x, y));
    canvas.dispatch("pointerup", pointer(7, x, y));
    assert(api.state().pin, "A tap works without first entering pin mode");
    assert(Math.abs(angleDelta(api.state().toYaw, 13.4)) < .01, "Camera targets the tapped longitude by the shortest turn");
    assert(Math.abs(api.state().yaw - beforeYaw) < 1 && Math.abs(api.state().toYaw - api.state().yaw) > 5,
        "Releasing capture before selectPin glides rather than snapping the camera");
    assert.equal(api.state().hold, null, "Synchronous lostpointercapture cannot erase the new gesture's result");
    assert(nodes.planner.open && /Near Berlin/.test(nodes.result.textContent));
    assert(nodes.brief.href.includes("from=pin") && !nodes.brief.hidden && !nodes.clear.hidden);

    // Ten pixels of finger travel is still a tap, and its release coordinate
    // (not its initial touch coordinate) is the point that gets pinned.
    app.tick(1140);
    const [jx, jy] = api.project(api.unit(-.13, 51.51));
    const downX = (jx * .397 + .5) * canvas.clientWidth, downY = (jy * .397 + .5) * canvas.clientHeight;
    const upX = downX + 8, upY = downY + 6;
    const expected = api.unproject((upX / canvas.clientWidth - .5) / .397, (upY / canvas.clientHeight - .5) / .397);
    const tappedPin = api.state().pin;
    canvas.dispatch("pointerdown", pointer(17, downX, downY));
    canvas.dispatch("pointermove", pointer(17, upX, upY));
    canvas.dispatch("pointerup", pointer(17, upX, upY));
    assert.notEqual(api.state().pin, tappedPin, "Finger jitter below 12px does not turn a tap into a drag");
    assert(Math.abs(angleDelta(api.state().toYaw, expected[0])) < .01 && Math.abs(api.state().toPitch - expected[1]) < .01);

    const priorPin = api.state().pin, priorTarget = api.state().toYaw;
    canvas.dispatch("pointerdown", pointer(8, 300, 300));
    canvas.dispatch("pointermove", pointer(8, 345, 300));
    canvas.dispatch("pointerup", pointer(8, 345, 300));
    assert.equal(api.state().pin, priorPin, "Dragging never drops a second pin");
    assert.notEqual(api.state().toYaw, priorTarget, "Dragging still turns the globe");
    canvas.dispatch("pointerdown", pointer(9, 100, 100, { button: 2 }));
    assert.equal(api.state().hold, null, "Secondary mouse buttons are ignored");

    nodes.pinButton.dispatch("click");
    assert(api.state().pinMode && !nodes.planner.open && nodes.summary.focusCount > 0);
    canvas.dispatch("pointerdown", pointer(10, 2, 2));
    canvas.dispatch("pointerup", pointer(10, 2, 2));
    assert(api.state().pinMode && /Tap inside the globe/.test(nodes.summary.textContent), "Missing the sphere keeps targeting armed");
    app.document.dispatch("keydown", { key: "Escape" });
    assert(!api.state().pinMode && nodes.summary.focusCount > 1, "Escape exits targeting with visible focus");

    app.html.setAttribute("data-prelaunch-veil", "true");
    canvas.dispatch("pointerdown", pointer(11, 300, 300));
    assert.equal(api.state().hold, null, "The globe never begins a gesture beneath the modal veil");
    app.html.removeAttribute?.("data-prelaunch-veil");
}

/* City input, visibility gating, bounded DPR and reduced motion. */
{
    const app = await boot({ reduced: true, iso: "2026-07-14T12:00:00Z", width: 900, dpr: 3 });
    const { api, nodes } = app;
    assert.equal(api.state().pixels, 1050, "Canvas backing store is capped at 1050px");
    assert.equal(app.raf.size, 0, "Reduced motion schedules no perpetual frame loop");
    assert.equal(api.timeDifference("Australia/Sydney"), 8, "July DST differs correctly from January");
    nodes.input.value = "sto";
    nodes.input.dispatch("keydown", { key: "Enter" });
    assert(/Stockholm, Sweden/.test(nodes.result.textContent));
    assert.deepEqual(app.pinStrokes.slice(-2), [73, 73], "Reduced motion draws the complete pin route immediately");
    assert.equal(app.raf.size, 0);
    const turn = api.state().drawnTurn;
    app.tick(4000);
    assert.equal(api.state().drawnTurn, turn, "No idle sway under reduced motion");

    app.setReduced(false);
    assert.equal(app.raf.size, 1, "Opting back into motion starts one loop, not a duplicate");
    app.body.classList.remove("stilledev-contact-open"); api.sync();
    assert(!api.state().running && app.raf.size === 0, "Hidden Contact cancels animation work");
    app.body.classList.add("stilledev-contact-open"); api.sync();
    assert.equal(app.requests.length, 1, "Reopening Contact reuses the local coastline fetch");
    app.html.setAttribute("data-prelaunch-veil", "true"); api.sync();
    assert(!api.state().running && app.raf.size === 0, "The development veil pauses the globe");
}

console.log("Contact atlas projection, direct pins, solar lighting and motion budgets passed.");
