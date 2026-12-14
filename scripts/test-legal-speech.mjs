// © 2026 Stilledev. All rights reserved.
// Read-aloud chunking, real Legal HTML extraction and speech lifecycle tests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { editions, overview, renderMain } from "../legal/render.mjs";

const source = readFileSync(new URL("../assets/js/stilledev-legal-speech.js", import.meta.url), "utf8");
let api;
const timers = new Map();
let timerId = 0;
runInNewContext(source, {
    __STILLEDEV_SPEECH_TEST__: value => { api = value; },
    setTimeout: fn => { timers.set(++timerId, fn); return timerId; },
    clearTimeout: id => timers.delete(id),
});

// --- Chunking ---------------------------------------------------------------
assert.deepEqual(Array.from(api.splitSpeechText("  One   short\nparagraph. ")), ["One short paragraph."]);
const long = "This is a complete sentence with enough words to make a sensible first passage for a browser voice. " +
    "This is the second complete sentence, and it should remain intact when the passage reaches its safe length. " +
    "Finally, a third sentence keeps the test beyond two chunks.".repeat(2);
const parts = api.splitSpeechText(long);
assert(parts.length > 1 && parts.every(part => part.length <= 240));
assert.equal(parts.join(" ").replace(/\s+/g, " "), long.replace(/\s+/g, " ").trim());
assert.equal(api.splitSpeechText("x".repeat(300)).every(part => part.length <= 240), true, "Unbroken strings still respect the ceiling");

// --- Minimal HTML DOM for testing the real renderer without a dependency ----
const ENTITIES = { amp: "&", quot: '"', apos: "'", nbsp: " ", copy: "©", mdash: "—", ndash: "–", hellip: "…" };
const decode = text => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, key) => {
    if (key[0] === "#") return String.fromCodePoint(parseInt(key.slice(key[1]?.toLowerCase() === "x" ? 2 : 1), key[1]?.toLowerCase() === "x" ? 16 : 10));
    return ENTITIES[key.toLowerCase()] ?? all;
});
class Node {
    constructor(tag, attrs = {}) {
        this.tagName = tag.toUpperCase();
        this.attrs = attrs;
        this.nodes = [];
        this.parentNode = null;
    }
    get children() { return this.nodes.filter(node => node instanceof Node); }
    get classList() { return new Set((this.attrs.class || "").split(/\s+/).filter(Boolean)); }
    get textContent() { return this.nodes.map(node => node instanceof Node ? node.textContent : node).join(""); }
    get cells() { return this.children.filter(node => ["TD", "TH"].includes(node.tagName)); }
    append(value) { this.nodes.push(String(value)); }
    remove() {
        if (!this.parentNode) return;
        this.parentNode.nodes = this.parentNode.nodes.filter(node => node !== this);
        this.parentNode = null;
    }
    cloneNode(deep = false) {
        const copy = new Node(this.tagName, { ...this.attrs });
        if (deep) for (const node of this.nodes) {
            const child = node instanceof Node ? node.cloneNode(true) : node;
            if (child instanceof Node) child.parentNode = copy;
            copy.nodes.push(child);
        }
        return copy;
    }
    matches(selector) {
        return selector.split(",").some(part => {
            const simple = part.trim();
            const tag = /^[a-z][a-z0-9]*/i.exec(simple)?.[0];
            if (tag && this.tagName !== tag.toUpperCase()) return false;
            for (const match of simple.matchAll(/\.([a-z0-9-]+)/gi)) if (!this.classList.has(match[1])) return false;
            for (const match of simple.matchAll(/\[([a-z-]+)(?:=['"]?([^\]'"]*)['"]?)?\]/gi)) {
                if (!(match[1] in this.attrs)) return false;
                if (match[2] && this.attrs[match[1]] !== match[2]) return false;
            }
            return Boolean(tag || simple.includes(".") || simple.includes("["));
        });
    }
    querySelectorAll(selector) {
        const alternatives = selector.split(",").map(item => item.trim().split(/\s+/));
        const found = [];
        const walk = node => {
            for (const child of node.children) {
                if (alternatives.some(chain => {
                    if (!child.matches(chain.at(-1))) return false;
                    let ancestor = child.parentNode;
                    for (let i = chain.length - 2; i >= 0; i--) {
                        while (ancestor && !ancestor.matches(chain[i])) ancestor = ancestor.parentNode;
                        if (!ancestor) return false;
                        ancestor = ancestor.parentNode;
                    }
                    return true;
                })) found.push(child);
                walk(child);
            }
        };
        walk(this);
        return found;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function parseHtml(html) {
    const root = new Node("root");
    let current = root;
    for (const token of html.match(/<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][^>]*>|[^<]+/gi) || []) {
        if (token.startsWith("<!--") || token.startsWith("<!")) continue;
        if (token.startsWith("</")) {
            const tag = token.slice(2, -1).trim().toUpperCase();
            while (current !== root) {
                const closing = current;
                current = current.parentNode;
                if (closing.tagName === tag) break;
            }
            continue;
        }
        if (token.startsWith("<")) {
            const tag = /^<([a-z][a-z0-9]*)/i.exec(token)[1];
            const attrs = {};
            const body = token.slice(tag.length + 1).replace(/\/?>$/, "");
            for (const match of body.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
                attrs[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? match[4] ?? "");
            }
            const node = new Node(tag, attrs);
            node.parentNode = current;
            current.nodes.push(node);
            if (!VOID.has(tag.toLowerCase()) && !token.endsWith("/>")) current = node;
        } else {
            current.nodes.push(decode(token));
        }
    }
    return root;
}

// --- Real generated document extraction ------------------------------------
const privacy = editions.find(doc => doc.slug === "privacy");
const article = parseHtml(renderMain(privacy, "en")).querySelector(".legal-article");
const extracted = api.extractSpeech(article);
const spoken = extracted.map(item => item.text);
const all = spoken.join("\n");
assert.equal(spoken[0], "Privacy Policy");
assert(spoken.includes("In brief") && !all.includes("Start here"), "Summary is read without UI kicker");
assert(spoken.some(text => /^1\. Who is responsible/.test(text)), "Numbered section heading is spoken");
assert(all.includes("Data: IP address") && all.includes("Legal basis:"), "Table cells gain column labels");
assert(!/Copy link|Download PDF|Download Word|On this page|All rights reserved|Version 1\.0/.test(all), "UI, metadata and copyright are excluded");
assert(all.includes("Legal inquiries") && all.includes("Oliver Stille"), "Contact and formal operator identity remain included");
assert(extracted.every(item => item.text.length <= 240 && item.region), "Every utterance is bounded and tied to a highlight region");
assert.equal(api.extractSpeech(parseHtml(renderMain(overview, "en")).querySelector(".legal-article")).length, 0, "Overview does not claim to be one legal document");

const fixture = parseHtml(`<article class="legal-article"><header class="legal-header--doc"><h1>Definitions</h1></header>
<section class="legal-section"><div class="legal-section-heading"><h2>1. Terms</h2><button>Copy link</button></div>
<dl><dt>Controller</dt><dd>Oliver Stille</dd><dt>Studio</dt><dd>Stilledev EF</dd></dl></section></article>`)
    .querySelector(".legal-article");
const definitions = api.extractSpeech(fixture).map(item => item.text).join("\n");
assert(definitions.includes("Controller: Oliver Stille") && definitions.includes("Studio: Stilledev EF") && !definitions.includes("Copy link"));
const swedish = api.extractSpeech(parseHtml(renderMain(privacy, "sv")).querySelector(".legal-article")).map(item => item.text).join("\n");
assert(swedish.startsWith("Integritetspolicy") && swedish.includes("Kort sagt") && !swedish.includes("Läs först"));

// --- Speech queue lifecycle -------------------------------------------------
class FakeSynth {
    constructor(nativePause = true) { this.nativePause = nativePause; this.spoken = []; this.cancelCount = 0; }
    speak(utterance) { this.current = utterance; this.spoken.push(utterance); this.speaking = true; this.pending = false; this.paused = false; }
    pause() { if (this.nativePause) this.paused = true; }
    resume() { if (this.nativePause) { this.paused = false; this.speaking = true; } }
    cancel() { this.cancelCount++; this.speaking = false; this.pending = false; this.paused = false; }
    end() { const utterance = this.current; this.speaking = false; utterance?.onend?.(); }
}
const makeController = (synth, events = []) => new api.LegalSpeechController({
    synth,
    utterance: text => ({ text }),
    onState: (state, reason) => events.push(`${state}:${reason}`),
});
const chunks = [{ text: "One" }, { text: "Two" }];
{
    const synth = new FakeSynth(), events = [];
    const controller = makeController(synth, events);
    assert(controller.start(chunks, "sv"));
    assert.equal(synth.spoken[0].lang, "sv-SE");
    const stale = synth.current;
    controller.stop();
    stale.onend();
    assert.equal(synth.spoken.length, 1, "Stale onend cannot speak after Stop");
    assert.equal(controller.state, "idle");
}
{
    const synth = new FakeSynth(), events = [];
    const controller = makeController(synth, events);
    controller.start(chunks, "en");
    controller.pause();
    assert.equal(controller.state, "paused" && synth.paused ? "paused" : "bad");
    const count = synth.spoken.length;
    controller.resume();
    assert.equal(synth.spoken.length, count, "Native resume continues the same utterance");
    synth.end();
    assert.equal(synth.spoken.at(-1).text, "Two");
    const last = synth.current;
    synth.end();
    last.onend();
    assert.deepEqual(events.filter(item => item === "idle:finished"), ["idle:finished"], "Finish is emitted exactly once");
}
{
    const synth = new FakeSynth(false);
    const controller = makeController(synth);
    controller.start(chunks);
    controller.pause();
    assert.equal(controller.state, "paused");
    controller.resume();
    assert.equal(synth.spoken.length, 2, "No-native-pause engine restarts only the current short passage");
    assert.equal(synth.spoken[1].text, "One");
}
{
    const synth = new FakeSynth();
    const controller = makeController(synth);
    controller.start(chunks);
    controller.pause();
    synth.end(); // The passage ended just as the visitor paused.
    controller.resume();
    assert.equal(synth.spoken.at(-1).text, "Two", "Resume advances when the paused utterance had already ended");
}
{
    const synth = new FakeSynth();
    synth.resume = () => { synth.paused = true; synth.speaking = false; };
    const controller = makeController(synth);
    controller.start(chunks);
    controller.pause();
    controller.resume();
    for (const run of [...timers.values()]) run();
    assert.equal(synth.spoken.length, 2, "Broken native resume restarts the current passage");
    assert.equal(synth.spoken.at(-1).text, "One");
}
{
    const synth = new FakeSynth(), events = [];
    const controller = makeController(synth, events);
    controller.start(chunks);
    synth.current.onerror({ error: "interrupted" });
    assert.equal(controller.state, "idle");
    assert(events.includes("idle:error"), "A real OS interruption surfaces an error state");
}

// --- On-device voice privacy -----------------------------------------------
{
    const voices = [
        { lang: "en-US", localService: false, default: true },
        { lang: "sv-SE", localService: true, default: false },
        { lang: "en-US", localService: true, default: false },
    ];
    const synth = new FakeSynth();
    synth.getVoices = () => voices;
    assert.equal(api.matchingVoice(synth, "en"), voices[2], "Remote default voice is never selected");
    assert.equal(api.matchingVoice(synth, "sv"), voices[1]);
    synth.getVoices = () => [voices[0]];
    assert.equal(api.matchingVoice(synth, "sv"), null);
    const events = [];
    const guarded = new api.LegalSpeechController({ synth, utterance: text => ({ text }), onState: (state, reason) => events.push(reason), requireVoice: true });
    assert.equal(guarded.start(chunks, "sv"), false);
    assert.equal(synth.spoken.length, 0, "No utterance is created without an on-device voice");
    assert(events.includes("voice-unavailable"));
    assert(guarded.start(chunks, "en", voices[2]));
    assert.equal(synth.spoken[0].voice, voices[2]);
    guarded.stop();
}

// --- Document / tab lifecycle hooks ----------------------------------------
{
    const documentEvents = {}, windowEvents = {};
    const synth = new FakeSynth();
    let ducks = 0;
    const document = {
        readyState: "complete", hidden: true,
        querySelector: () => null,
        addEventListener: (name, fn) => { (documentEvents[name] ||= []).push(fn); },
    };
    const window = {
        speechSynthesis: synth,
        SpeechSynthesisUtterance: class {},
        StilledevMusic: { setDucked: () => { ducks++; } },
        addEventListener: (name, fn) => { (windowEvents[name] ||= []).push(fn); },
    };
    runInNewContext(source, { window, document, setTimeout, clearTimeout });
    documentEvents.visibilitychange[0]();
    windowEvents.pagehide[0]();
    windowEvents["stilledev-legal-leave"][0]();
    windowEvents.popstate[0]();
    windowEvents.beforeprint[0]();
    assert.equal(synth.cancelCount, 5, "Visibility, pagehide, SPA leave, popstate and print all cancel speech");
    assert(ducks >= 5, "Every lifecycle exit releases music ducking");
}
assert(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), "Speech persists no preference or history");

console.log(`Legal speech passed (${extracted.length} bounded EN privacy passages + lifecycle checks).`);
