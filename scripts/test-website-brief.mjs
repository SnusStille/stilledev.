// © 2026 Stilledev. All rights reserved.
// Behavioural tests for the public website brief without a browser or network.
// Run: node scripts/test-website-brief.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../assets/js/stilledev-website-brief.js", import.meta.url), "utf8");
let passed = 0;
function check(name, condition) {
    assert.ok(condition, name);
    passed++;
}

class Element {
    constructor(tagName = "div") {
        this.tagName = tagName.toUpperCase();
        this.hidden = false;
        this.disabled = false;
        this.value = "";
        this.checked = false;
        this.textContent = "";
        this.href = "";
        this.dataset = {};
        this.attributes = {};
        this.listeners = new Map();
        this.label = null;
        this.selectedOptions = [];
        this.focused = false;
    }
    addEventListener(type, listener) {
        const list = this.listeners.get(type) || [];
        list.push(listener);
        this.listeners.set(type, list);
    }
    async emit(type) {
        const event = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
        for (const listener of this.listeners.get(type) || []) await listener(event);
        return event;
    }
    closest(selector) { return selector === "label" ? this.label : null; }
    focus() { this.focused = true; }
    scrollIntoView() { this.scrolled = true; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    querySelector(selector) { return this.childrenMap?.[selector] || null; }
}

function makeHarness(language = "en") {
    const form = new Element("form");
    const review = new Element("section");
    const output = new Element("pre");
    const count = new Element("p");
    const status = new Element("p");
    const fallback = new Element("a");
    const confirm = new Element("button");
    const reviewButton = new Element("button");
    const editButton = new Element("button");
    const heading = new Element("h3");
    review.hidden = true;
    fallback.hidden = true;
    review.childrenMap = { h3: heading };

    const initial = {
        goal: "We need a clear website for our studio and new customers.",
        company: "Example AB",
        name: "Ada Lovelace",
        email: "ada@example.test",
        website: "",
    };
    const fields = {
        projectType: Object.assign(new Element("input"), { value: "new", checked: true }),
        goal: Object.assign(new Element("textarea"), { value: initial.goal }),
        timeline: Object.assign(new Element("select"), { value: "1-3-months" }),
        budget: Object.assign(new Element("select"), { value: "20000-50000" }),
        company: Object.assign(new Element("input"), { value: initial.company }),
        name: Object.assign(new Element("input"), { value: initial.name }),
        email: Object.assign(new Element("input"), { value: initial.email }),
        website: Object.assign(new Element("input"), { value: "" }),
    };
    fields.projectType.label = Object.assign(new Element("label"), { textContent: language === "sv" ? "En ny hemsida" : "A new website" });
    fields.timeline.selectedOptions = [{ textContent: language === "sv" ? "Inom 1–3 månader" : "Within 1–3 months" }];
    fields.budget.selectedOptions = [{ textContent: language === "sv" ? "20 000–50 000 kr" : "SEK 20,000–50,000" }];
    const features = [
        Object.assign(new Element("input"), { value: "contact", checked: true }),
        Object.assign(new Element("input"), { value: "languages", checked: false }),
    ];
    features[0].label = Object.assign(new Element("label"), { textContent: language === "sv" ? "Kontaktformulär" : "Contact or enquiry forms" });
    features[1].label = Object.assign(new Element("label"), { textContent: language === "sv" ? "Flera språk" : "Multiple languages" });
    fields.features = features;

    const selectors = {
        "[data-brief-review-panel]": review,
        "[data-brief-output]": output,
        "[data-brief-count]": count,
        "[data-brief-status]": status,
        "[data-brief-email]": fallback,
        "[data-brief-confirm]": confirm,
        "[data-brief-review]": reviewButton,
        "[data-brief-edit]": editButton,
        '[name="goal"]': fields.goal,
        '[name="projectType"]:checked': fields.projectType,
    };
    form.fields = fields;
    form.elements = { namedItem: name => fields[name] || null };
    form.querySelector = selector => selectors[selector] || null;
    form.querySelectorAll = selector => selector === '[name="features"]' ? features : [];
    form.reportValidity = () => form.valid !== false && fields.goal.value.trim().length >= 20 && fields.goal.value.length <= 700;
    form.reset = () => {
        for (const [name, value] of Object.entries(initial)) fields[name].value = value;
        fields.website.value = "";
        fields.projectType.checked = true;
        features.forEach((item, index) => { item.checked = index === 0; });
        form.valid = true;
        form.resetCalled = true;
    };

    class MockFormData {
        constructor(target) { this.target = target; }
        get(name) { return this.target.fields[name]?.value ?? ""; }
        getAll(name) { return (this.target.fields[name] || []).filter(item => item.checked).map(item => item.value); }
    }

    const calls = [];
    const queue = [];
    const timers = new Map();
    const windowListeners = new Map();
    let timerId = 0;
    let uuid = 0;
    const window = {
        crypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}` },
        addEventListener: (type, listener) => windowListeners.set(type, listener),
    };
    const document = {
        documentElement: { lang: language },
        querySelector: selector => selector === "[data-website-brief]" ? form : null,
    };
    const fetch = async (url, options) => {
        const call = { url, options, body: JSON.parse(options.body) };
        calls.push(call);
        const next = queue.shift();
        if (!next) throw new Error("Unexpected fetch");
        if (typeof next === "function") return next(call);
        if (next instanceof Error) throw next;
        return {
            status: next.status,
            ok: next.status >= 200 && next.status < 300,
            json: async () => next.body || {},
        };
    };
    runInNewContext(source, {
        window,
        document,
        FormData: MockFormData,
        fetch,
        AbortController,
        matchMedia: () => ({ matches: false }),
        setTimeout: fn => { timers.set(++timerId, fn); return timerId; },
        clearTimeout: id => timers.delete(id),
    });

    return {
        form, fields, features, review, output, count, status, fallback, confirm,
        reviewButton, editButton, heading, calls, queue, timers, windowListeners,
        reviewBrief: () => reviewButton.emit("click"),
        submit: () => form.emit("submit"),
    };
}

// Browser validation and explicit review gate.
{
    const h = makeHarness();
    h.fields.goal.value = "Too short";
    await h.reviewBrief();
    check("short goals stay behind browser validation", h.review.hidden && h.calls.length === 0);
    h.fields.goal.value = "We need a clear website for our studio and new customers.";
    await h.submit();
    check("first submit opens review instead of sending", !h.review.hidden && h.calls.length === 0);
    check("review contains recipient, sender and formatted brief", h.output.textContent.includes("info@stilledev.se") && h.output.textContent.includes("Ada Lovelace") && h.output.textContent.includes("Project: A new website"));
    check("review exposes character count and focuses heading", /\/ 2000$/.test(h.count.textContent) && h.heading.focused);

    await h.form.emit("input");
    check("editing invalidates a prior review", h.review.hidden && h.fallback.hidden && h.status.textContent === "");
    await h.reviewBrief();
    h.queue.push({ status: 503 });
    await h.submit();
    check("private request has the expected API shape", h.calls.length === 1 && h.calls[0].url === "/api/conversation" && h.calls[0].body.mode === "private" && h.calls[0].body.message.length <= 2000);
    check("request ID is a UUID", /^[0-9a-f-]{36}$/.test(h.calls[0].body.requestId));
    check("delivery outage exposes localized mailto fallback", !h.fallback.hidden && h.status.dataset.state === "error" && h.fallback.href.startsWith("mailto:info@stilledev.se?") && h.fallback.href.includes("Ada%20Lovelace"));
    check("pending state is always released", !h.confirm.disabled && !h.reviewButton.disabled && !("aria-busy" in h.form.attributes) && h.timers.size === 0);

    const firstId = h.calls[0].body.requestId;
    h.queue.push({ status: 429 });
    await h.submit();
    check("retry reuses the same idempotency key", h.calls.length === 2 && h.calls[1].body.requestId === firstId);
    check("rate limit has its own feedback", h.status.textContent.includes("Too many") && !h.fallback.hidden);

    await h.editButton.emit("click");
    check("edit button closes review and focuses goal", h.review.hidden && h.fields.goal.focused);
    h.fields.goal.value += " Updated scope.";
    await h.form.emit("input");
    await h.reviewBrief();
    h.queue.push({ status: 200, body: { ok: true } });
    await h.submit();
    check("a new submission after edit gets a fresh UUID", h.calls.length === 3 && h.calls[2].body.requestId !== firstId);
    check("success resets the form and review state", h.form.resetCalled && h.review.hidden && h.fallback.hidden && h.status.textContent.includes("sent"));

    await h.reviewBrief();
    h.queue.push(new Error("offline"));
    await h.submit();
    check("network failure uses safe fallback without sending data elsewhere", !h.fallback.hidden && h.status.textContent.includes("could not be sent") && h.calls.length === 4);

    const beforeHoneypot = h.calls.length;
    h.fields.website.value = "bot";
    const honeypotEvent = await h.submit();
    check("honeypot submission is prevented without fetch", honeypotEvent.defaultPrevented && h.calls.length === beforeHoneypot);
}

// A hidden page aborts an in-flight request; Swedish failures stay Swedish.
{
    const h = makeHarness();
    await h.reviewBrief();
    let resolveFetch;
    h.queue.push(() => new Promise(resolve => { resolveFetch = resolve; }));
    const pending = h.submit();
    check("in-flight submit is marked busy", h.form.attributes["aria-busy"] === "true" && h.confirm.disabled);
    h.windowListeners.get("pagehide")();
    check("pagehide aborts the active request", h.calls[0].options.signal.aborted);
    resolveFetch({ status: 200, ok: true, json: async () => ({ ok: true }) });
    await pending;

    const sv = makeHarness("sv");
    await sv.reviewBrief();
    sv.queue.push({ status: 404 });
    await sv.submit();
    check("Swedish delivery fallback is localized", sv.status.textContent.includes("Formuläret kan inte skickas") && sv.fallback.textContent.includes("mejlprogram"));
}

console.log(`Website brief behaviour passed (${passed} checks).`);
