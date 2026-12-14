// © 2026 Stilledev. All rights reserved.
// Local browser read-aloud for Legal documents. No audio files, speech service,
// stored preference or reading history. Every navigation/visibility exit cancels.
(() => {
    "use strict";

    const LABELS = {
        en: {
            group: "Read aloud", listen: "Listen", pause: "Pause", resume: "Resume", stop: "Stop",
            reading: "Reading aloud", paused: "Reading paused", stopped: "Reading stopped",
            finished: "Finished reading", error: "Read aloud could not start in this browser. The full text remains available above.",
            hint: "Uses an on-device voice; nothing is sent to a speech service",
            loadingVoice: "Looking for an on-device voice…",
            voiceUnavailable: "No on-device voice for this language was found. Check your browser or system speech settings; the full text remains available above."
        },
        sv: {
            group: "Lyssna på dokumentet", listen: "Lyssna", pause: "Pausa", resume: "Återuppta", stop: "Stoppa",
            reading: "Läser upp dokumentet", paused: "Uppläsningen är pausad", stopped: "Uppläsningen har stoppats",
            finished: "Uppläsningen är klar", error: "Uppläsning kunde inte starta i den här webbläsaren. Fulltexten finns kvar ovan.",
            hint: "Använder en röst på enheten; inget skickas till en rösttjänst",
            loadingVoice: "Letar efter en röst på enheten…",
            voiceUnavailable: "Ingen röst på enheten hittades för det här språket. Kontrollera systemets röstinställningar; fulltexten finns kvar ovan."
        }
    };

    // Keep each utterance below the length at which several Chromium voice
    // engines silently stop. Prefer a sentence, clause and finally word edge.
    function splitSpeechText(value, max = 240) {
        const text = String(value || "").replace(/\s+/g, " ").trim();
        if (!text) return [];
        if (text.length <= max) return [text];
        const parts = [];
        let rest = text;
        while (rest.length > max) {
            const window = rest.slice(0, max + 1);
            let cut = -1;
            const sentence = /[.!?…]["”’)\]]*\s+(?=[A-ZÅÄÖ0-9“"'])/g;
            let match;
            while ((match = sentence.exec(window))) {
                const end = match.index + match[0].length;
                if (end >= Math.min(60, max * 0.35)) cut = end;
            }
            if (cut < 0) {
                const clause = Math.max(window.lastIndexOf("; "), window.lastIndexOf(": "), window.lastIndexOf(", "));
                if (clause >= max * 0.55) cut = clause + 2;
            }
            if (cut < 0) cut = window.lastIndexOf(" ");
            if (cut < Math.floor(max * 0.45)) cut = max;
            parts.push(rest.slice(0, cut).trim());
            rest = rest.slice(cut).trim();
        }
        if (rest) parts.push(rest);
        return parts;
    }

    class LegalSpeechController {
        constructor({ synth, utterance, onState = () => {}, onChunk = () => {}, voice = () => null, requireVoice = false }) {
            this.synth = synth;
            this.utterance = utterance;
            this.onState = onState;
            this.onChunk = onChunk;
            this.voice = voice;
            this.requireVoice = requireVoice;
            this.selectedVoice = null;
            this.state = "idle";
            this.chunks = [];
            this.index = 0;
            this.token = 0;
            this.lang = "en";
            this.nativePause = false;
            this.resumePending = false;
            this.watchdog = 0;
        }

        clearWatchdog() {
            if (this.watchdog) clearTimeout(this.watchdog);
            this.watchdog = 0;
        }

        start(chunks, lang = "en", selectedVoice = null) {
            this.stop("replaced");
            if (!chunks.length) return false;
            const chosen = selectedVoice || this.voice(lang);
            if (this.requireVoice && !chosen) {
                this.onState("idle", "voice-unavailable", { index: 0, total: 0 });
                return false;
            }
            this.selectedVoice = chosen;
            this.chunks = chunks;
            this.index = 0;
            this.lang = lang;
            this.state = "playing";
            this.nativePause = false;
            this.resumePending = false;
            const token = ++this.token;
            this.onState("playing", "started", this.progress());
            this.speak(token);
            return true;
        }

        progress() {
            return { index: this.index, total: this.chunks.length };
        }

        speak(token) {
            if (token !== this.token || this.state !== "playing") return;
            if (this.index >= this.chunks.length) return this.finish(token);
            const item = this.chunks[this.index];
            this.onChunk(item, this.progress());
            let utterance;
            try {
                utterance = this.utterance(item.text);
                const selected = this.selectedVoice;
                utterance.lang = selected?.lang?.replace("_", "-") || (this.lang === "sv" ? "sv-SE" : "en-GB");
                if (selected) utterance.voice = selected;
                utterance.rate = 1;
                utterance.pitch = 1;
                utterance.volume = 1;
            } catch {
                return this.fail(token);
            }
            utterance.onend = () => {
                if (token !== this.token) return;
                this.index++;
                if (this.index >= this.chunks.length) return this.finish(token);
                if (this.state === "paused") {
                    this.resumePending = true;
                    return;
                }
                if (this.state === "playing") this.speak(token);
            };
            utterance.onerror = () => {
                // Our own cancel() always invalidates the token first. A
                // current-token interruption is therefore a real engine stop.
                if (token !== this.token || this.state !== "playing") return;
                this.fail(token);
            };
            try {
                this.synth.speak(utterance);
            } catch {
                this.fail(token);
            }
        }

        pause() {
            if (this.state !== "playing") return;
            this.clearWatchdog();
            this.state = "paused";
            this.resumePending = false;
            try {
                this.synth.pause();
                this.nativePause = Boolean(this.synth.paused);
                if (!this.nativePause) {
                    // Engines without native pause resume at the start of this
                    // short passage rather than pretending to pause.
                    this.token++;
                    this.synth.cancel();
                }
            } catch {
                this.nativePause = false;
                this.token++;
            }
            this.onState("paused", "paused", this.progress());
        }

        resume() {
            if (this.state !== "paused") return;
            this.state = "playing";
            this.onState("playing", "resumed", this.progress());
            if (this.resumePending || !this.nativePause) {
                this.resumePending = false;
                this.nativePause = false;
                this.speak(++this.token);
                return;
            }
            const token = this.token;
            try {
                this.synth.resume();
            } catch {
                this.nativePause = false;
                this.speak(++this.token);
                return;
            }
            // A few mobile engines report pause but never resume. Restart only
            // the current short passage if resume left the queue inactive.
            this.clearWatchdog();
            this.watchdog = setTimeout(() => {
                if (token !== this.token || this.state !== "playing") return;
                if (this.synth.paused || (!this.synth.speaking && !this.synth.pending)) {
                    this.token++;
                    try { this.synth.cancel(); } catch {}
                    this.nativePause = false;
                    this.speak(this.token);
                }
            }, 600);
        }

        toggle() {
            if (this.state === "playing") this.pause();
            else if (this.state === "paused") this.resume();
        }

        finish(token) {
            if (token !== this.token) return;
            this.clearWatchdog();
            const total = this.chunks.length;
            this.token++;
            this.state = "idle";
            this.chunks = [];
            this.nativePause = false;
            this.resumePending = false;
            this.selectedVoice = null;
            this.onChunk(null, { index: total, total });
            this.onState("idle", "finished", { index: total, total });
        }

        fail(token) {
            if (token !== this.token) return;
            this.stop("error");
        }

        stop(reason = "stopped") {
            this.clearWatchdog();
            const wasActive = this.state !== "idle" || this.chunks.length > 0;
            this.token++;
            this.state = "idle";
            this.chunks = [];
            this.index = 0;
            this.nativePause = false;
            this.resumePending = false;
            this.selectedVoice = null;
            try { this.synth.cancel(); } catch {}
            if (wasActive || reason === "error") {
                this.onChunk(null, { index: 0, total: 0 });
                this.onState("idle", reason, { index: 0, total: 0 });
            }
        }
    }

    function cleanText(element, removeSpans = false) {
        const clone = element.cloneNode(true);
        clone.querySelectorAll("script,style,button,svg,[aria-hidden='true'],.legal-speech,.legal-speech-status").forEach(node => node.remove());
        if (removeSpans) clone.querySelectorAll("span").forEach(node => node.remove());
        clone.querySelectorAll("br,th,td,dt,dd,p,li").forEach(node => node.append(" "));
        return clone.textContent.replace(/\s+/g, " ").trim();
    }

    // Pull prose in reading order, not UI chrome. Tables gain their column
    // labels and definition lists join each term to its description.
    function extractSpeech(article) {
        const chunks = [];
        const add = (text, region) => {
            for (const part of splitSpeechText(text)) chunks.push({ text: part, region });
        };
        const table = (node, region) => {
            const headers = [...node.querySelectorAll("thead th")].map(cell => cleanText(cell));
            node.querySelectorAll("tbody tr").forEach(row => {
                const text = [...row.cells].map((cell, index) => {
                    const value = cleanText(cell);
                    return headers[index] ? `${headers[index]}: ${value}` : value;
                }).filter(Boolean).join(". ");
                add(text, region);
            });
        };
        const block = (node, region) => {
            if (node.matches("button,script,style,.legal-section-heading,.legal-section-share,.legal-request,.legal-actions,.legal-meta,.legal-toc,[hidden]")) return;
            if (node.matches("table")) return table(node, region);
            if (node.matches(".legal-table-wrap") && node.querySelector("table")) return table(node.querySelector("table"), region);
            if (node.matches("ul,ol")) {
                [...node.children].filter(item => item.tagName === "LI").forEach((item, index) => {
                    add((node.tagName === "OL" ? `${index + 1}. ` : "") + cleanText(item), region);
                });
                return;
            }
            if (node.matches("dl")) {
                const children = [...node.children];
                for (let i = 0; i < children.length; i++) {
                    if (children[i].tagName !== "DT") continue;
                    const description = children.slice(i + 1).find(item => item.tagName === "DD");
                    add(`${cleanText(children[i])}${description ? ": " + cleanText(description) : ""}`, region);
                    if (description) i = children.indexOf(description);
                }
                return;
            }
            if (node.matches("h1,h2,h3,h4,p,li,blockquote")) return add(cleanText(node), region);
            if (node.children.length) return [...node.children].forEach(child => block(child, region));
            add(cleanText(node), region);
        };

        const header = article.querySelector(".legal-header--doc");
        if (!header) return chunks;
        const title = header.querySelector("h1");
        if (title) add(cleanText(title), header);
        header.querySelectorAll(".legal-intro").forEach(node => block(node, header));
        article.querySelectorAll(".legal-lead").forEach(node => block(node, node));

        const summary = article.querySelector(".legal-plain-summary");
        if (summary) {
            const heading = summary.querySelector("summary");
            if (heading) add(cleanText(heading, true), summary);
            [...summary.children].filter(node => node.tagName !== "SUMMARY").forEach(node => block(node, summary));
        }
        article.querySelectorAll(".legal-section").forEach(section => {
            const heading = section.querySelector(".legal-section-heading h2");
            if (heading) add(cleanText(heading), section);
            [...section.children].forEach(node => block(node, section));
        });
        const contact = article.querySelector(".legal-contact");
        if (contact) {
            [...contact.children].filter(node => !node.matches(".legal-copyright,.legal-signature")).forEach(node => block(node, contact));
        }
        return chunks;
    }

    function matchingVoice(synth, lang) {
        try {
            const voices = synth.getVoices?.() || [];
            const prefix = lang === "sv" ? "sv" : "en";
            // localService is the Web Speech API's explicit on-device flag.
            // Never fall back to a cloud voice: Legal text must not leave the
            // device merely because a browser lists a remote default first.
            const matching = voices.filter(item => item.localService === true &&
                String(item.lang).toLowerCase().replace("_", "-").startsWith(prefix));
            return matching.find(item => item.default) || matching[0] || null;
        } catch {
            return null;
        }
    }

    if (globalThis.__STILLEDEV_SPEECH_TEST__) {
        globalThis.__STILLEDEV_SPEECH_TEST__({ splitSpeechText, LegalSpeechController, cleanText, extractSpeech, matchingVoice });
    }
    if (typeof document === "undefined") return;
    const synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance !== "function") return;

    let currentRoot;
    let currentUi;
    let activeRegion;
    let voiceRequest = 0;
    let pendingUi;
    const controller = new LegalSpeechController({
        synth,
        utterance: text => new SpeechSynthesisUtterance(text),
        voice: lang => matchingVoice(synth, lang),
        requireVoice: true,
        onChunk(item) {
            if (currentUi && item) {
                const progress = Math.round((controller.index / Math.max(1, controller.chunks.length)) * 100);
                currentUi.progressNode.textContent = progress + "%";
            }
            if (activeRegion === item?.region) return;
            activeRegion?.classList.remove("legal-speech-active");
            activeRegion = item?.region || null;
            activeRegion?.classList.add("legal-speech-active");
        },
        onState(state, reason, progress) {
            window.StilledevMusic?.setDucked?.(state === "playing");
            if (!currentUi) return;
            const { root, toggle, label, stop, status, progressNode, t } = currentUi;
            root.dataset.legalSpeechState = state;
            label.textContent = state === "playing" ? t.pause : state === "paused" ? t.resume : t.listen;
            toggle.setAttribute("aria-label", label.textContent);
            stop.disabled = state === "idle";
            progressNode.textContent = reason === "finished" ? "100%" : state === "idle" ? "" : progressNode.textContent;
            const messages = {
                started: t.reading, resumed: t.reading, paused: t.paused,
                stopped: t.stopped, finished: t.finished, error: t.error,
                "voice-unavailable": t.voiceUnavailable
            };
            status.textContent = messages[reason] || "";
            status.dataset.state = reason === "error" || reason === "voice-unavailable" ? "error" : state;
            if (reason === "finished") progressNode.textContent = `${Math.round((progress.index / Math.max(1, progress.total)) * 100)}%`;
        }
    });

    function cancel(reason = "cancelled") {
        voiceRequest++;
        if (pendingUi) {
            pendingUi.toggle.disabled = false;
            pendingUi.status.textContent = "";
            pendingUi = undefined;
        }
        controller.stop(reason);
        window.StilledevMusic?.setDucked?.(false);
    }

    function listen(root, ui, article, lang) {
        const immediate = matchingVoice(synth, lang);
        if (immediate) {
            controller.start(extractSpeech(article), lang, immediate);
            return;
        }
        // Chromium populates its voice list asynchronously. Wait briefly for
        // voiceschanged, but never fall back to a remote or unknown voice.
        const request = ++voiceRequest;
        pendingUi = ui;
        ui.toggle.disabled = true;
        ui.status.textContent = ui.t.loadingVoice;
        ui.status.dataset.state = "loading";
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            synth.removeEventListener?.("voiceschanged", finish);
            if (request !== voiceRequest || currentRoot !== root || document.hidden) {
                if (pendingUi === ui) { ui.toggle.disabled = false; pendingUi = undefined; }
                return;
            }
            pendingUi = undefined;
            ui.toggle.disabled = false;
            const voice = matchingVoice(synth, lang);
            if (voice) {
                controller.start(extractSpeech(article), lang, voice);
            } else {
                ui.status.textContent = ui.t.voiceUnavailable;
                ui.status.dataset.state = "error";
            }
        };
        const timer = setTimeout(finish, 900);
        synth.addEventListener?.("voiceschanged", finish, { once: true });
    }

    function setup() {
        const root = document.querySelector(".legal-main");
        if (!root || !root.querySelector(".legal-header--doc")) {
            if (controller.state !== "idle") cancel();
            return;
        }
        if (currentRoot && currentRoot !== root) cancel("replaced");
        if (root.dataset.legalSpeech === "on") return;
        const actions = root.querySelector(".legal-header--doc .legal-actions");
        const article = root.querySelector(".legal-article");
        if (!actions || !article) return;

        const lang = root.lang === "sv" || document.documentElement.lang === "sv" ? "sv" : "en";
        const t = LABELS[lang];
        root.dataset.legalSpeech = "on";
        root.dataset.legalSpeechState = "idle";

        const group = document.createElement("div");
        group.className = "legal-speech";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", t.group);
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "legal-control legal-speech-toggle";
        toggle.title = t.hint;
        toggle.setAttribute("aria-label", t.listen);
        toggle.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3 8v4h3l4 3V5L6 8H3Z"/><path d="M13 7c1.5 1.6 1.5 4.4 0 6M15.5 4.8c3 2.9 3 7.5 0 10.4"/></svg><span data-legal-speech-label>' + t.listen + "</span>";
        const stop = document.createElement("button");
        stop.type = "button";
        stop.className = "legal-control legal-speech-stop";
        stop.textContent = t.stop;
        stop.disabled = true;
        const progressNode = document.createElement("span");
        progressNode.className = "legal-speech-progress";
        progressNode.setAttribute("aria-hidden", "true");
        const status = document.createElement("span");
        status.className = "legal-speech-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        status.setAttribute("aria-atomic", "true");
        group.append(toggle, stop, progressNode);
        actions.append(group, status);

        const ui = { root, toggle, label: toggle.querySelector("[data-legal-speech-label]"), stop, status, progressNode, t };
        currentRoot = root;
        currentUi = ui;
        toggle.addEventListener("click", () => {
            if (controller.state === "idle") {
                currentRoot = root;
                currentUi = ui;
                listen(root, ui, article, lang);
            } else {
                controller.toggle();
            }
        });
        stop.addEventListener("click", () => controller.stop("stopped"));
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
    else setup();
    document.addEventListener("stilledev-legal-content", setup);
    window.addEventListener("stilledev-legal-leave", () => cancel());
    window.addEventListener("popstate", () => cancel());
    window.addEventListener("pagehide", () => cancel());
    window.addEventListener("beforeprint", () => cancel());
    document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
    document.addEventListener("click", event => {
        const link = event.target.closest?.("a[href][data-legal-language]");
        if (link) cancel();
    }, true);
})();
