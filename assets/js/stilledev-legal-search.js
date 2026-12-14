// Bilingual, section-level Legal search. Indexes are fetched on intent, cached
// in memory, and searched locally. No query, history or preference is stored or
// sent to an analytics/search service.
(() => {
    const LABELS = {
        en: {
            search: "Search Legal", placeholder: "Search terms, privacy, refunds, AI…",
            both: "Include Swedish results", close: "Close search", loading: "Loading the local index…",
            unavailable: "Search is unavailable right now. All documents remain available in the navigation.",
            empty: "Search every document and section. Try “withdrawal”, “delete my data” or “AI Act”.",
            none: "No matching sections. Try fewer words or include the other language.",
            results: n => `${n} matching ${n === 1 ? "section" : "sections"}`,
            documents: n => `${n} documents`, all: n => `See all ${n} results`, shortcut: "⌘K",
        },
        sv: {
            search: "Sök i juridiken", placeholder: "Sök villkor, integritet, ångerrätt, AI…",
            both: "Inkludera engelska träffar", close: "Stäng sökningen", loading: "Läser in det lokala indexet…",
            unavailable: "Sökningen kunde inte läsas in. Alla dokument finns fortfarande i navigeringen.",
            empty: "Sök i alla dokument och avsnitt. Prova ”ångerrätt”, ”radera uppgifter” eller ”AI-förordningen”.",
            none: "Inga träffar. Prova färre ord eller inkludera det andra språket.",
            results: n => `${n} matchande avsnitt`, documents: n => `${n} dokument`,
            all: n => `Visa alla ${n} träffar`, shortcut: "⌘K",
        },
    };
    const indexes = new Map();
    const fold = value => String(value).toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const STOP_WORDS = new Set(("a an and are as at be by can do does for from how i in is it me my of on or our that the to we what when where who why with you your " +
        "att av de den det du en ett för hur i jag kan med min mina mitt om och eller som till vad vi var vem").split(/\s+/));
    const EQUIVALENTS = [
        ["delet", "eras", "remov", "rader"],
        ["cookie", "kak"],
        ["refund", "aterbetal"],
        ["cancel", "avbok"],
        ["withdraw", "angerratt", "angeratt"],
        ["licenc", "licens"],
        ["data", "uppgift"],
    ];
    function queryGroups(rawQuery) {
        const words = [...new Set(fold(rawQuery).trim().split(/\s+/).filter(Boolean))].slice(0, 16);
        const meaningful = words.filter(word => !STOP_WORDS.has(word));
        return (meaningful.length ? meaningful : words).slice(0, 12).map(word =>
            EQUIVALENTS.find(group => group.some(term => word.startsWith(term) || term.startsWith(word))) || [word]
        );
    }
    const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    function hasToken(text, token) {
        if (token === "ai" || token === "eu") return new RegExp(`(?:^|[^a-z0-9])${token}(?:$|[^a-z0-9])`).test(text);
        if (token.length <= 4) return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(token)}`).test(text);
        return text.includes(token);
    }
    const hasGroup = (text, group) => group.some(token => hasToken(text, token));
    function tokenIndex(text, token, from = 0) {
        if (token.length > 4) return text.indexOf(token, from);
        const pattern = token === "ai" || token === "eu"
            ? `(?:^|[^a-z0-9])${token}(?=$|[^a-z0-9])`
            : `(?:^|[^a-z0-9])${escapeRegExp(token)}`;
        const match = new RegExp(pattern).exec(text.slice(from));
        return match ? from + match.index + match[0].length - token.length : -1;
    }

    function prepare(data) {
        if (data?.version !== 1 || !data.docs || !Array.isArray(data.entries)) throw new Error("Invalid legal index");
        const entries = data.entries.map(entry => {
            const doc = data.docs[entry.d];
            if (!doc) throw new Error("Unknown legal document in index");
            const own = fold(`${entry.h} ${entry.t}`);
            return {
                ...entry, own,
                heading: fold(entry.h), body: fold(entry.t),
                all: fold(`${doc.title} ${doc.description} ${entry.h} ${entry.t}`),
            };
        });
        return { ...data, entries };
    }
    function loadIndex(lang) {
        if (!indexes.has(lang)) {
            const request = fetch(`/_legal/search/${lang}.json`, { credentials: "same-origin" })
                .then(response => { if (!response.ok) throw new Error("Index unavailable"); return response.json(); })
                .then(prepare)
                .catch(error => { indexes.delete(lang); throw error; });
            indexes.set(lang, request);
        }
        return indexes.get(lang);
    }
    function occurrences(text, group, cap = 4) {
        let best = 0;
        for (const token of group) {
            let count = 0, at = 0;
            if (token.length <= 4) {
                const flags = token === "ai" || token === "eu" ? "g" : "g";
                const pattern = token === "ai" || token === "eu"
                    ? `(?:^|[^a-z0-9])${token}(?=$|[^a-z0-9])`
                    : `(?:^|[^a-z0-9])${escapeRegExp(token)}`;
                count = Math.min(cap, [...text.matchAll(new RegExp(pattern, flags))].length);
            } else {
                while (count < cap && (at = text.indexOf(token, at)) !== -1) { count++; at += token.length; }
            }
            best = Math.max(best, count);
        }
        return best;
    }
    function searchIndexes(sources, rawQuery) {
        const phrase = fold(rawQuery).trim().replace(/\s+/g, " "), groups = queryGroups(rawQuery);
        if (!groups.length) return [];
        const matches = [];
        for (const { lang, index } of sources) {
            for (const entry of index.entries) {
                if (!groups.every(group => hasGroup(entry.all, group))) continue;
                // A document-title word alone returns the document overview,
                // not eighteen indistinguishable sections from that document.
                if (entry.s && !groups.some(group => hasGroup(entry.own, group))) continue;
                const doc = index.docs[entry.d];
                const foldedDoc = fold(doc.title), foldedDescription = fold(doc.description);
                let score = entry.s ? 0 : 5;
                for (const group of groups) {
                    if (hasGroup(foldedDoc, group)) score += 7;
                    if (hasGroup(entry.heading, group)) score += 6;
                    if (hasGroup(foldedDescription, group)) score += 2;
                    score += occurrences(entry.body, group, 3);
                }
                const bareHeading = entry.heading.replace(/^\d+(?:\.\d+)*\.?\s+/, "");
                if (bareHeading === phrase) score += 9;
                else if (groups.length > 1 && entry.heading.includes(phrase)) score += 7;
                else if (groups.length > 1 && entry.body.includes(phrase)) score += 4;
                // A first-person deletion request is looking for the right to
                // erasure, rather than every paragraph that mentions deletion.
                if (entry.s === "your-rights" && /\b(my|mine|mina?|mitt|jag|i)\b/i.test(rawQuery) &&
                    groups.some(group => group.includes("delet")) && groups.some(group => group.includes("data"))) score += 10;
                matches.push({ lang, doc, entry, score });
            }
        }
        return matches.sort((a, b) => b.score - a.score || a.entry.d.localeCompare(b.entry.d) || a.entry.s.localeCompare(b.entry.s));
    }
    function diverse(matches, limit, perDocument = 3) {
        const picked = [], counts = new Map(), remainder = [];
        for (const match of matches) {
            const key = `${match.lang}/${match.entry.d}`, count = counts.get(key) || 0;
            if (count < perDocument && picked.length < limit) { picked.push(match); counts.set(key, count + 1); }
            else remainder.push(match);
        }
        return picked.concat(remainder.slice(0, Math.max(0, limit - picked.length)));
    }
    function foldMap(text) {
        let folded = "";
        const map = [];
        for (let index = 0; index < text.length;) {
            const code = text.codePointAt(index), char = String.fromCodePoint(code), part = fold(char);
            for (let k = 0; k < part.length; k++) map.push(index);
            folded += part; index += char.length;
        }
        return { folded, map };
    }
    function snippet(match, rawQuery) {
        const text = match.entry.t, mapped = foldMap(text), groups = queryGroups(rawQuery);
        const tokens = [...new Set(groups.flat().filter(token => hasToken(mapped.folded, token)))].sort((a, b) => b.length - a.length);
        const candidates = [];
        for (const token of tokens) {
            let at = 0, count = 0;
            while (count++ < 32 && (at = tokenIndex(mapped.folded, token, at)) !== -1) { candidates.push(at); at += token.length; }
        }
        if (!candidates.length) return { text: text.slice(0, 190), ranges: [], prefix: "", suffix: text.length > 190 ? "…" : "" };
        // Pick the 200-character window that covers the most query concepts,
        // not merely the first common word (for example "data" before "erased").
        let first = candidates[0], best = -1;
        for (const candidate of candidates) {
            const low = Math.max(0, candidate - 60), high = Math.min(mapped.folded.length, candidate + 140);
            const window = mapped.folded.slice(low, high);
            const coverage = groups.filter(group => hasGroup(window, group)).length;
            const hits = tokens.reduce((sum, token) => sum + (hasToken(window, token) ? 1 : 0), 0);
            const score = coverage * 100 + hits;
            if (score > best) { best = score; first = candidate; }
        }
        const originalAt = mapped.map[first] || 0;
        let start = Math.max(0, originalAt - 60), end = Math.min(text.length, originalAt + 140);
        if (start > 0) { const space = text.indexOf(" ", start); if (space !== -1 && space < start + 20) start = space + 1; }
        if (end < text.length) { const space = text.lastIndexOf(" ", end); if (space > end - 22) end = space; }
        const slice = text.slice(start, end), local = foldMap(slice), ranges = [];
        for (const token of tokens) {
            let at = 0;
            while ((at = tokenIndex(local.folded, token, at)) !== -1) {
                const from = local.map[at], to = at + token.length < local.map.length ? local.map[at + token.length] : slice.length;
                ranges.push([from, to]); at += token.length;
            }
        }
        ranges.sort((a, b) => a[0] - b[0]);
        const merged = [];
        for (const range of ranges) {
            const previous = merged.at(-1);
            if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1]);
            else merged.push(range);
        }
        return { text: slice, ranges: merged, prefix: start > 0 ? "…" : "", suffix: end < text.length ? "…" : "" };
    }
    function appendSnippet(parent, match, query) {
        const part = snippet(match, query);
        parent.append(part.prefix);
        let offset = 0;
        for (const [start, end] of part.ranges) {
            parent.append(part.text.slice(offset, start));
            const mark = document.createElement("mark"); mark.textContent = part.text.slice(start, end);
            parent.append(mark); offset = end;
        }
        parent.append(part.text.slice(offset), part.suffix);
    }
    function resultNode(match, query, standalone, position, prefix) {
        const item = document.createElement("li"); item.className = "legal-search-result";
        const link = document.createElement("a");
        link.href = (standalone ? match.doc.read : match.doc.page) + (match.entry.s ? `#${match.entry.s}` : "");
        link.id = `legal-search-option-${prefix}-${position}`;
        const meta = document.createElement("span"); meta.className = "legal-search-result-meta";
        meta.append(match.doc.title);
        const language = document.createElement("span"); language.className = "legal-search-result-lang";
        language.textContent = match.lang.toUpperCase(); language.lang = match.lang; meta.append(language);
        const heading = document.createElement("strong"); heading.textContent = match.entry.h;
        if (!match.entry.s) heading.className = "legal-search-result-overview";
        const excerpt = document.createElement("p"); appendSnippet(excerpt, match, query);
        link.append(meta, heading, excerpt); item.append(link);
        return item;
    }

    function setup(main) {
        if (!main?.matches?.(".legal-main") || main.dataset.legalSearch === "on") return;
        main.dataset.legalSearch = "on";
        const lang = main.lang === "sv" ? "sv" : "en";
        const t = LABELS[lang], other = lang === "sv" ? "en" : "sv";
        const standalone = document.body.classList.contains("legal-page") && !document.getElementById("stilledev-policy-reader");
        if (!/Mac|iPhone|iPad/.test(navigator.platform)) t.shortcut = "Ctrl K";
        let both = false, active = -1, visible = [], generation = 0, opener = null;

        const dialog = document.createElement("dialog");
        dialog.className = "legal-search-dialog"; dialog.id = "legal-search-dialog";
        dialog.setAttribute("aria-labelledby", "legal-search-title");
        dialog.innerHTML = `<div class="legal-search-shell">
            <header class="legal-search-header"><div><span class="legal-search-kicker">Stilledev · Legal</span><h2 id="legal-search-title">${t.search}</h2></div><button type="button" class="legal-search-close" aria-label="${t.close}">×</button></header>
            <label class="legal-search-field"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15 L22 22"/></svg><input type="search" maxlength="96" autocomplete="off" placeholder="${t.placeholder}" aria-label="${t.search}" aria-controls="legal-search-results"><kbd>${t.shortcut}</kbd></label>
            <div class="legal-search-options"><label><input type="checkbox"> ${t.both}</label><output role="status" aria-live="polite"></output></div>
            <ol class="legal-search-results" id="legal-search-results"></ol>
            <p class="legal-search-hint"><span>↑ ↓</span> ${lang === "sv" ? "välj" : "navigate"} <span>↵</span> ${lang === "sv" ? "öppna" : "open"} <span>Esc</span> ${lang === "sv" ? "stäng" : "close"}</p>
        </div>`;
        main.append(dialog);
        const input = dialog.querySelector("input[type=search]"), checkbox = dialog.querySelector("input[type=checkbox]");
        const output = dialog.querySelector("output"), list = dialog.querySelector(".legal-search-results");

        const trigger = document.createElement("button");
        trigger.type = "button"; trigger.className = "legal-search-trigger";
        trigger.setAttribute("aria-haspopup", "dialog"); trigger.setAttribute("aria-controls", dialog.id);
        trigger.setAttribute("aria-keyshortcuts", "Control+K Meta+K"); trigger.setAttribute("aria-label", `${t.search} (${t.shortcut})`);
        trigger.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15 L22 22"/></svg><span>${lang === "sv" ? "Sök" : "Search"}</span><kbd aria-hidden="true">${t.shortcut}</kbd>`;
        const chrome = main.querySelector(".legal-chrome");
        let right = chrome?.querySelector(".legal-chrome-right");
        if (chrome && !right) {
            right = document.createElement("div"); right.className = "legal-chrome-right";
            const languages = chrome.querySelector(".legal-languages"); if (languages) right.append(languages);
            chrome.append(right);
        }
        (right || chrome || main).prepend(trigger);
        trigger.addEventListener("pointerenter", () => { loadIndex(lang).catch(() => {}); }, { once: true });

        async function sources(includeBoth) {
            const requested = includeBoth ? [lang, other] : [lang];
            const loaded = await Promise.all(requested.map(loadIndex));
            return requested.map((language, i) => ({ lang: language, index: loaded[i] }));
        }
        function paint(matches, query, targetList, limit, prefix) {
            targetList.replaceChildren();
            const items = diverse(matches, limit, limit <= 10 ? 2 : 3);
            const fragment = document.createDocumentFragment();
            items.forEach((match, index) => fragment.append(resultNode(match, query, standalone, index, prefix)));
            targetList.append(fragment);
            return { total: matches.length, items };
        }
        async function runModal() {
            const query = input.value.trim(), token = ++generation;
            if (!query) { list.replaceChildren(); output.textContent = ""; active = -1; showMessage(t.empty); return; }
            output.textContent = t.loading;
            try {
                const found = searchIndexes(await sources(both), query);
                if (token !== generation) return;
                const painted = paint(found, query, list, 36, "modal");
                const total = painted.total; visible = painted.items;
                active = -1; input.removeAttribute("aria-activedescendant");
                output.textContent = t.results(total);
                if (!total) showMessage(t.none);
            } catch {
                if (token === generation) { output.textContent = ""; showMessage(t.unavailable); }
            }
        }
        function showMessage(message) {
            const item = document.createElement("li"); item.className = "legal-search-message"; item.textContent = message;
            list.replaceChildren(item);
        }
        function openSearch(value) {
            opener = document.activeElement;
            if (typeof value === "string") input.value = value;
            if (!dialog.open) dialog.showModal();
            input.focus(); input.select();
            void runModal();
        }
        function move(delta) {
            if (!visible.length) return;
            active = (active + delta + visible.length) % visible.length;
            const link = list.querySelectorAll("a")[active];
            list.querySelectorAll("a.is-active").forEach(node => node.classList.remove("is-active"));
            link.classList.add("is-active"); input.setAttribute("aria-activedescendant", link.id);
            link.scrollIntoView({ block: "nearest" });
        }
        let scheduled = 0;
        const scheduleModal = () => { cancelAnimationFrame(scheduled); scheduled = requestAnimationFrame(runModal); };
        input.addEventListener("input", scheduleModal);
        checkbox.addEventListener("change", () => { both = checkbox.checked; void runModal(); });
        input.addEventListener("keydown", event => {
            if (event.key === "ArrowDown") { event.preventDefault(); move(1); }
            else if (event.key === "ArrowUp") { event.preventDefault(); move(-1); }
            else if (event.key === "Enter" && visible.length) { event.preventDefault(); list.querySelectorAll("a")[Math.max(0, active)]?.click(); }
            else if (event.key === "Escape" && input.value) { event.preventDefault(); event.stopPropagation(); input.value = ""; void runModal(); }
        });
        list.addEventListener("click", event => { if (event.target.closest("a")) dialog.close(); });
        dialog.querySelector(".legal-search-close").addEventListener("click", () => dialog.close());
        dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
        dialog.addEventListener("close", () => { generation++; opener?.focus?.({ preventScroll: true }); });
        trigger.addEventListener("click", () => openSearch());

        // The overview field searches the same complete index inline; clearing it
        // brings back the ordinary seven-document directory.
        const finder = main.querySelector(".legal-finder");
        if (finder) {
            finder.hidden = false;
            const inlineInput = finder.querySelector("input"), inlineOutput = finder.querySelector("output");
            inlineInput.placeholder = t.placeholder;
            const inlineList = document.createElement("ol"); inlineList.className = "legal-search-inline"; inlineList.hidden = true;
            finder.after(inlineList);
            const directory = main.querySelector(".legal-index--policies > ul");
            const plates = [...main.querySelectorAll(".legal-prism i")];
            const docOrder = [...directory.children].map(row => row.dataset.document);
            let inlineGeneration = 0;
            inlineOutput.textContent = t.documents(docOrder.length);
            inlineInput.addEventListener("input", async () => {
                const query = inlineInput.value.trim(), token = ++inlineGeneration;
                if (!query) {
                    inlineList.hidden = true; inlineList.replaceChildren(); directory.hidden = false;
                    plates.forEach(plate => plate.classList.remove("is-dim")); inlineOutput.textContent = t.documents(docOrder.length); return;
                }
                inlineOutput.textContent = t.loading;
                try {
                    const found = searchIndexes(await sources(false), query);
                    if (token !== inlineGeneration) return;
                    const painted = paint(found, query, inlineList, 8, "inline");
                    directory.hidden = true; inlineList.hidden = false; inlineOutput.textContent = t.results(painted.total);
                    const matched = new Set(found.map(match => match.entry.d));
                    plates.forEach((plate, index) => plate.classList.toggle("is-dim", !matched.has(docOrder[index])));
                    if (!found.length) {
                        const message = document.createElement("li"); message.className = "legal-search-message"; message.textContent = t.none; inlineList.append(message);
                    } else if (painted.total > painted.items.length) {
                        const more = document.createElement("li"); more.className = "legal-search-more";
                        const button = document.createElement("button"); button.type = "button"; button.textContent = t.all(found.length);
                        button.addEventListener("click", () => openSearch(query));
                        more.append(button); inlineList.append(more);
                    }
                } catch { if (token === inlineGeneration) { inlineOutput.textContent = ""; inlineList.hidden = false; inlineList.innerHTML = `<li class="legal-search-message">${t.unavailable}</li>`; } }
            });
            inlineInput.addEventListener("keydown", event => {
                if (event.key === "Escape" && inlineInput.value) {
                    event.preventDefault(); event.stopPropagation(); inlineInput.value = ""; inlineInput.dispatchEvent(new Event("input"));
                } else if (event.key === "ArrowDown" && inlineList.querySelector("a")) {
                    event.preventDefault(); inlineList.querySelector("a")?.focus();
                } else if (event.key === "Enter" && inlineList.querySelector("a")) {
                    event.preventDefault(); inlineList.querySelector("a")?.click();
                }
            });
        }

        main._openLegalSearch = openSearch;
    }

    function currentMain() {
        return document.querySelector("#stilledev-policy-reader:not([hidden]) .legal-main, body.legal-page .legal-main");
    }
    function boot() {
        document.querySelectorAll(".legal-main").forEach(setup);
    }
    document.addEventListener("keydown", event => {
        const target = event.target;
        const editing = target?.matches?.("input,textarea,select,[contenteditable=true]");
        const command = (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k";
        const slash = event.key === "/" && !editing && !event.metaKey && !event.ctrlKey && !event.altKey;
        if (!command && !slash) return;
        const main = currentMain();
        if (!main) return;
        event.preventDefault(); setup(main); main._openLegalSearch?.();
    });
    document.addEventListener("stilledev-legal-content", event => setup(event.target));
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
    else boot();
    if (globalThis.__STILLEDEV_SEARCH_TEST__) globalThis.__STILLEDEV_SEARCH_TEST__({ fold, prepare, searchIndexes, snippet, queryGroups });
})();
