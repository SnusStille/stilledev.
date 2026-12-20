#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Contact/footer removals, native-resolution NavUI labels and Labs typography.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const exists = path => existsSync(new URL("../" + path, import.meta.url));
const home = read("index.html");
const bundle = read("assets/js/app.1780406240914.js");

/* Contact, footer and orbit-only markup contracts. */
{
    const footer = home.match(/<nav class="stilledev-site-footer-nav"[\s\S]*?<\/nav>/)?.[0] || "";
    assert.deepEqual([...footer.matchAll(/>([^<>]+)<\/a>/g)].map(match => match[1]), ["Home", "Labs", "Legal"]);
    assert(!home.includes("Save contact") && !home.includes("stilledev.vcf") && !exists("assets/meta/stilledev.vcf"));
    assert(home.includes('data-copy-text="info@stilledev.se"') && home.includes('href="mailto:info@stilledev.se"'),
        "Copy email and direct email remain available");
    for (const file of ["index.html", "assets/js/stilledev-launch-tools.js", "assets/css/stilledev-launch-tools.css", "oliver-portfolio/public/studio/entry.js"]) {
        assert(!/selected-work|launch-projects/.test(read(file)), `${file} has no orphaned Projects dialog/trigger code`);
    }
    for (const file of ["index.html", "assets/js/stilledev-core.js", "assets/css/stilledev-contact-links.css"]) {
        assert(!/atlas-hint|atlas-planner|Remote project|Tap to drop a pin|Drag to orbit\s*<span|data-pin-mode/.test(read(file)),
            `${file} has no globe hints or Remote project UI`);
    }
    assert(!home.includes("studio-earth") && !home.includes("data-turn="));
    assert(home.includes("stille-core.webp") && home.includes('tide-orbit'));
    assert(home.includes('stilledev-river.js?v=2') && home.includes('stilledev-harbour.css?v=2'));
    const river=read("assets/js/stilledev-river.js");
    assert(river.includes('data-launch-time') && !/20\d{2}-\d{2}-\d{2}/.test(river), "The gate supplies the postcard date");
    assert(!/data-plan-call|inquiry-cta|call-clock|call-slot/.test(home+river), "No retired clock or project buttons on Contact");
    for (const path of ["oliver-portfolio/index.html","oliver-stille.html"]) {
        const labs=read(path);
        assert(!/stilledev-chrome-pending|stilledev-chrome-reveal/.test(labs),"Labs must not wait for the home renderer");
        const nav=labs.match(/<nav class="stilledev-site-footer-nav"[\s\S]*?<\/nav>/)?.[0] || "";
        assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),["/","/oliver-stille","/legal"]);
    }
    const inks=[...home.matchAll(/data-ink="([a-z]+)"/g)].map(match=>match[1]);
    assert.equal(inks.length,3);
    for(const name of ["morning","day","afternoon",...inks,...inks.map(ink=>ink+"-small")]) {
        assert(exists("assets/harbour/"+name+".webp"), "Missing harbour artwork for "+name);
    }
    assert(home.includes('stilledev-core.js?v=3') && home.includes('stilledev-contact-links.css?v=34'));
    assert(home.includes('stilledev-scene-labels.css?v=2') && home.includes('window._CACHE_="1780406240914"') && home.includes('.js?v=argent-15'));
}

/* Labs, basic Labs and BudAI all use the landing page's real NB Architekt weights. */
{
    const fonts = read("oliver-portfolio/src/assets/styles/fonts.scss");
    for (const [weight, name] of [[300, "Light"], [400, "Regular"], [700, "Bold"]]) {
        const path = `assets/fonts/NBArchitektStd-${name}-export/NBArchitektStd-${name}.woff2`;
        assert(exists(path));
        assert(fonts.includes(`font-weight: ${weight}`) && fonts.includes(`/${path}`), `Labs loads real NB Architekt ${name}`);
    }
    const labsHTML = read("oliver-portfolio/index.html");
    assert.equal((labsHTML.match(/rel="preload"[^>]+NBArchitektStd/g) || []).length, 3);
    assert(!/urbanist|pro-font/i.test(labsHTML), "Labs preloads only the studio family");
    for (const file of ["oliver-portfolio/public/studio/atmosphere.css", "oliver-portfolio/public/studio/brief.css", "assets/css/stilledev-pages.css"]) {
        const css = read(file);
        assert(!/Urbanist|ProFontWindows|font-weight:\s*(?:500|600|800|900)|font:\s*(?:500|600|800|900)/.test(css), `${file} has no legacy/synthetic UI font`);
        if (file.endsWith("brief.css")) assert(css.includes("nbarchitekt,monospace"), "Brief inherits the shared NB Architekt faces");
        else assert(css.includes("NBArchitektStd-Regular") && css.includes("NBArchitektStd-Bold"), `${file} shares the landing fonts`);
        assert(!css.includes("system-ui"), `${file} has no system-ui typography`);
    }
    assert(read("assets/css/stilledev-pages.css").includes("font: 400 16px/1.65 var(--mono)"), "Basic Labs body copy is NB Architekt too");
    for (const file of ["oliver-portfolio/src/features/projects/components/StudioHero.vue", "oliver-portfolio/public/studio/brief.html", "oliver-portfolio/public/studio/brief.js", "oliver-portfolio/public/studio/entry.js"]) {
        const source = read(file);
        assert(!/[↗←↑▷Ⅱ]/.test(source), `${file} does not depend on missing arrow/playback font glyphs`);
        assert(source.includes("<svg"), `${file} uses vector icons`);
    }
    assert(!read("assets/css/stilledev-scene-nav.css").includes("Urbanist"), "Basic/Legal navigation uses NB Architekt Bold");

    const artworkProps = new Set([
        "oliver-portfolio/src/three/objects/avatar/apple-watch.ts",
        "oliver-portfolio/src/three/objects/avatar/shirt-print.ts",
        "oliver-portfolio/src/three/objects/room/redbull.ts",
    ]);
    const walk = path => readdirSync(new URL("../" + path, import.meta.url), { withFileTypes: true }).flatMap(entry => {
        const child = `${path}/${entry.name}`;
        return entry.isDirectory() ? walk(child) : [child];
    });
    for (const file of walk("oliver-portfolio/src").filter(file => /\.(?:vue|scss|ts)$/.test(file))) {
        if (artworkProps.has(file)) continue;
        const source = read(file);
        assert(!/Urbanist|ProFontWindows/.test(source), `${file} has no legacy Labs UI family`);
        for (const line of source.split("\n")) {
            const isMockupArtwork = file.endsWith("DirectionStudio.vue") &&
                (/DirectionPreviewSans/.test(line) || /Georgia,serif|Arial/.test(line));
            if (isMockupArtwork) continue;
            assert(!/font-weight:\s*(?:500|600|800|900)|font:\s*(?:500|600|800|900)/.test(line), `${file} uses only 300/400/700 UI weights: ${line.trim()}`);
            if (/^\s*(?:font|font-family)\s*:/.test(line) && !/font:\s*inherit|font-synthesis/.test(line)) {
                assert(/var\(--font-studio\)|var\(--mono\)|nbarchitekt/.test(line), `${file} has an explicit non-studio UI font: ${line.trim()}`);
            }
        }
    }
    const direction = read("oliver-portfolio/src/features/projects/components/DirectionStudio.vue");
    assert(direction.includes(".window.signal strong") && direction.includes("DirectionPreviewSans"),
        "Only the website preview retains its deliberate Urbanist artwork face");

    // Vite has already run when the canonical build reaches this suite.
    const builtCSS = readdirSync(new URL("../oliver-portfolio/dist/assets", import.meta.url))
        .filter(file => file.endsWith(".css")).map(file => read(`oliver-portfolio/dist/assets/${file}`)).join("\n");
    assert(builtCSS.includes("NBArchitektStd-Regular") && builtCSS.includes("nbarchitekt"));
    assert(!builtCSS.includes("pro-font-windows") && !builtCSS.includes("urbanist-400") && !builtCSS.includes("urbanist-700"));
}

/* Execute the shipped NavUIItem class against a stand-in GLUI/DOM. */
async function navHarness({ fontReady = true } = {}) {
    const mirrors = Object.fromEntries(["work", "contact"].map(id => [id, { textContent: "", style: {} }]));
    const state = { delta: 0, calls: [], fired: [], links: [], keys: [], bindings: {}, policyOpen: false };
    const parent = { ui: { alpha: 1, group: { seo: true }, parent: { alpha: 1, parent: null } } };
    const document = {
        fonts: { load: async () => [], check: () => fontReady },
        querySelector: selector => mirrors[/data-scene-label="(\w+)"/.exec(selector)?.[1]] || null,
    };
    const math = Object.create(Math);
    math.random = () => .12;
    math.smoothStep = (a, b, value) => {
        const x = Math.max(0, Math.min(1, (value - a) / (b - a)));
        return x * x * (3 - 2 * x);
    };
    const component = {
        initClass(_Type, spec) {
            const wrapper = { x: 100.26, y: 40.26, alpha: 1, parent: parent.ui };
            const hit = {
                alpha: 1, parent: wrapper,
                interact(over, click, href, label) { Object.assign(this, { over, click, href, label }); },
            };
            const text = {
                alpha: 1, string: "_", parent: wrapper,
                mesh: { shader: { neverRender: false } },
                loaded: async () => {},
                tween(values) { Object.assign(this, values); },
                setText(value) { this.string = String(value); return Promise.resolve(); },
                getTextString() { return this.string; },
                getAlpha() { let alpha = this.alpha, node = this.parent; for (; node; node = node.parent) alpha *= node.alpha ?? 1; return alpha; },
            };
            Object.assign(this, { wrapper, hit, text });
            assert.equal(spec.refName, "wrapper");
        },
        wait: async predicate => { while (!predicate()) await Promise.resolve(); },
        bind(name, callback) { state.bindings[name] = callback; },
        events: { sub(name, callback) { if (name === "down") state.keys.push(callback); } },
        startRender(callback, fps) { this.render = callback; this.renderFPS = fps; },
        get(name) { assert.equal(name, "ViewController/scrollDeltaV"); return state.delta; },
        set(name, value) { state.calls.push([name, value]); state.bindings[name]?.(value); },
        fire(name) { state.fired.push(name); },
        flag() {},
    };
    const sandbox = {
        console, document, Math: math, Keyboard: { DOWN: "down" },
        window: { devicePixelRatio: 2, document, StilledevPolicy: { close(continueWith) { state.continueWith = continueWith; return state.policyOpen; } } },
        GLUIElement: class {}, XComponent: class {}, FragUIHelper: class {},
        Inherit() {},
        GLA11y: { objectNode(hit) { state.links.push(hit); } },
        Class(fn) { Object.assign(fn.prototype, component, { parent }); return fn; },
    };
    const start = bundle.indexOf("Class((function NavUIItem(");
    const end = bundle.indexOf(",Class((function PBRCapture(", start);
    assert(start > 0 && end > start, "Shipped NavUIItem class was located without evaluating the whole bundle");
    const NavUIItem = vm.runInNewContext(`(${bundle.slice(start, end)})`, sandbox);
    const work = new NavUIItem({ text: "Work" });
    const contact = new NavUIItem({ text: "Contact" });
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    return { work, contact, mirrors, state, parent };
}

{
    const { work, contact, mirrors, state, parent } = await navHarness();
    for (const item of [work, contact]) {
        assert.equal(item.text.mesh.shader.neverRender, true, "Only the blurry GL glyph draw is retired");
        assert.equal(item.renderFPS, 12);
        assert.equal(item.hit.alpha, 0, "The original invisible WebGL hit area remains");
    }
    assert.equal(state.links.length, 2, "The two original GLA11y controls remain the only links");
    work.render(); contact.render();
    assert.equal(mirrors.work.textContent, "Work");
    assert.equal(mirrors.contact.textContent, "Contact");
    assert.equal(mirrors.work.style.transform, "translate(100.5px, 39px)");
    parent.ui.alpha = .5; work.text.alpha = .7; work.render();
    assert.equal(mirrors.work.style.opacity, "0.350", "Nav fade and hover alpha multiply exactly");

    contact.hit.click();
    assert(state.calls.some(([key, value]) => key === "ViewController/contact" && value === true));
    state.delta = 0; contact.render();
    assert.equal(mirrors.contact.textContent, "CLOSE-X");
    contact.hit.click();
    assert.equal(state.calls.at(-1)[0], "ViewController/contact");
    assert.equal(state.calls.at(-1)[1], false);
    contact.render();
    assert.equal(mirrors.contact.textContent, "Contact");

    state.bindings["ViewController/contact"]?.(true);
    state.keys.forEach(callback => callback({ key: "Escape" }));
    assert.equal(state.calls.at(-1)[1], false, "Escape closes Contact through the existing keyboard path");
    work.hit.click();
    assert(state.fired.includes("ViewController/goToWork"));
    assert(state.calls.some(([key, value]) => key === "Work/project" && value === null));

    state.delta = 80; contact.render();
    assert(/^[A-Za-z0-9-]+$/.test(mirrors.contact.textContent) && /\d/.test(mirrors.contact.textContent) && mirrors.contact.textContent !== "Contact",
        `The mirror keeps the original scroll-digit animation (got ${JSON.stringify(mirrors.contact.textContent)})`);
    assert.equal(state.links[1].label, "Contact", "Digit animation never changes the accessible link name");

    state.policyOpen = true;
    const count = state.calls.length;
    contact.hit.click();
    assert.equal(state.calls.length, count, "An open policy panel still intercepts Contact");
}

{
    const { work, mirrors } = await navHarness({ fontReady: false });
    work.render();
    assert.equal(work.text.mesh.shader.neverRender, false, "WebGL text remains as a safe fallback if WOFF2 fails");
    assert.equal(mirrors.work.style.opacity, undefined, "Fallback never paints a second font over GL text");
}

console.log("Contact/footer removals, native NavUI mirror behaviour and NB Architekt Labs typography passed.");
