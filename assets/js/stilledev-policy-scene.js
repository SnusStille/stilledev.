(() => {
    const reader = document.getElementById("stilledev-policy-reader");
    const direct = document.body.hasAttribute("data-policy-entry");
    const routePattern = /^\/legal(?:\/(sv))?(?:\/([a-z][a-z0-9-]*))?\/?$/;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const baseTitle = "Stilledev";
    const content = new Map();
    const positions = new Map();
    let active = false;
    let entry;
    let opener;
    let previousTitle = direct ? baseTitle : document.title;
    let closeTimer;
    let request = 0;
    let entryCount = 0;
    let closing;

    const routeFor = path => {
        const match = routePattern.exec(path);
        if (!match) return null;
        return { lang: match[1] || "en", slug: match[2] || "overview", path: path.replace(/\/$/, "") };
    };

    const readPath = url => "/legal/read" + url.pathname.slice("/legal".length) + url.hash;

    for (const type of ["wheel", "touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mousemove", "mouseup"]) {
        reader.addEventListener(type, event => event.stopPropagation(), { passive: true });
    }
    reader.addEventListener("scroll", () => {
        if (active && entry) positions.set(entry.id, reader.scrollTop);
    }, { passive: true });

    function documentFor(route) {
        if (!content.has(route.path)) {
            const response = fetch(`/_legal/content/${route.lang}/${route.slug}.html`).then(async result => {
                if (!result.ok) throw new Error("Legal document is unavailable");
                const main = new DOMParser().parseFromString(await result.text(), "text/html").querySelector("main[data-legal-path]");
                if (main?.dataset.legalPath !== route.path) throw new Error("Unexpected legal document");
                return main;
            }).catch(error => {
                content.delete(route.path);
                throw error;
            });
            content.set(route.path, response);
        }
        return content.get(route.path);
    }

    function fallback(url) {
        location.assign(readPath(url));
    }

    function focusContent(hash, position = 0) {
        let target;
        if (hash) {
            try {
                target = document.getElementById(decodeURIComponent(hash.slice(1)));
                if (!reader.contains(target)) target = null;
            } catch {
                // A malformed or obsolete fragment can still open the document.
            }
        }
        reader.scrollTop = target
            ? reader.scrollTop + target.getBoundingClientRect().top - reader.getBoundingClientRect().top - 20
            : position;
        (target || reader.querySelector("h1")).focus({ preventScroll: true });
    }

    function setupArchive(main) {
        const prism = main.querySelector(".legal-prism");
        if (!prism || prism.dataset.legalPrism === "on") return;
        prism.dataset.legalPrism = "on";
        const header = prism.closest("header");
        const balance = prism.querySelector(".balance");
        let release, frame=0, clientX=0;
        const settle = () => {
            cancelAnimationFrame(frame);
            frame=0;
            clearTimeout(release);
            balance.style.removeProperty("--turn");
            balance.style.removeProperty("--angle");
            release = setTimeout(() => balance.removeAttribute("data-moving"), 960);
        };
        function tilt(x) {
            clearTimeout(release);
            if(!balance.hasAttribute("data-moving")) balance.setAttribute("data-moving", "");
            balance.style.setProperty("--angle", (x*17).toFixed(2)+"deg");
            balance.style.setProperty("--turn", (-x*25).toFixed(2)+"deg");
        }
        // Coalesce high-rate pointer input before reading geometry. No
        // repeated reads between style writes, even on a 240 Hz trackpad.
        header.addEventListener("pointermove", e => {
            if (reducedMotion.matches || e.pointerType === "touch") return;
            clientX=e.clientX;
            if(!frame) frame=requestAnimationFrame(()=>{
                frame=0;
                const rect=header.getBoundingClientRect();
                if(rect.width) tilt((clientX-rect.left)/rect.width - .5);
            });
        });
        header.addEventListener("pointercancel",settle);
        header.addEventListener("pointerup", e => {
            if (e.pointerType !== "touch" || reducedMotion.matches || e.target.closest("a,summary,button")) return;
            const box = prism.getBoundingClientRect();
            tilt(e.clientX < box.left + box.width/2 ? -.54 : .54);
            release = setTimeout(settle, 850);
        });
        header.addEventListener("pointerleave", e => {
            if (e.pointerType !== "touch") settle();
        });
        const rows = main.querySelectorAll(".legal-index--policies li[data-document]");
        rows.forEach((row,i) => {
            const light = balance.querySelectorAll("i")[i];
            const show = () => {
                if (!reducedMotion.matches) tilt((i-3)/7);
                if (light) light.classList.add("is-current");
            };
            const reset = () => { settle(); if(light) light.classList.remove("is-current"); };
            row.addEventListener("pointerenter",e=>{ if(e.pointerType!=="touch") show(); });
            row.addEventListener("pointerleave",e=>{ if(e.pointerType!=="touch") reset(); });
            row.addEventListener("focusin",show);
            row.addEventListener("focusout",reset);
        });
    }

    function reveal(main, state, hash, position) {
        setupArchive(main);
        const entering = !active;
        clearTimeout(closeTimer);
        entry = state;
        if (reader.firstElementChild !== main) reader.replaceChildren(main);
        main.querySelectorAll("[data-cookie-settings]").forEach(button => { button.hidden = false; });
        document.title = main.dataset.legalTitle;
        if (entering) {
            active = true;
            reader.inert = false;
            reader.removeAttribute("data-leaving");
            reader.hidden = false;
            document.body.classList.add("stilledev-policy-open");
            window.StilledevContact.open(window.StilledevContact.isOpen());
            window.dispatchEvent(new Event("stilledev-policy-change"));
        }
        focusContent(hash, position);
        // Notify reading controls only after the reader is visible and the
        // deep-link scroll has settled, so progress and search measure layout once.
        main.dispatchEvent(new Event("stilledev-legal-content", { bubbles: true }));
    }

    function dismiss(restoreContact) {
        window.dispatchEvent(new Event("stilledev-legal-leave"));
        active = false;
        entry = undefined;
        reader.inert = true;
        reader.removeAttribute("aria-busy");
        if (reducedMotion.matches) reader.hidden = true;
        else {
            reader.setAttribute("data-leaving", "");
            closeTimer = setTimeout(() => { reader.hidden = true; }, 450);
        }
        document.body.classList.remove("stilledev-policy-open");
        if (!restoreContact) window.StilledevContact.close();
        window.dispatchEvent(new Event("stilledev-policy-change"));
        document.title = previousTitle;
        const focus = opener?.getClientRects().length ? opener : document.querySelector('[aria-label="Contact"]');
        focus?.focus({ preventScroll: true });
    }

    function replaceWithHome() {
        const state = { ...history.state };
        delete state.stilledevPolicy;
        delete state.stilledevScenePath;
        delete state.stilledevLegal;
        history.replaceState(state, "", "/");
    }

    function close(onClosed) {
        if (!active && !closing) return false;
        if (closing) return true;
        request++;
        const previous = entry;
        dismiss(previous.contact && !onClosed);
        if (previous.depth > 0) {
            closing = { onClosed };
            history.go(-previous.depth);
        } else {
            replaceWithHome();
            onClosed?.();
        }
        return true;
    }

    function newEntry(depth, contact) {
        return { id: `${Date.now()}-${++entryCount}`, depth, contact };
    }

    function saveEntry(state, url, method, scenePath = history.state?.stilledevScenePath || "") {
        history[method]({
            ...history.state,
            stilledevPolicy: true,
            stilledevScenePath: scenePath,
            stilledevLegal: state,
        }, "", url);
    }

    async function show(url, state, method, scenePath, reset = false) {
        const route = routeFor(url.pathname);
        if (!route) return;
        const token = ++request;
        if (active && reader.firstElementChild?.dataset.legalPath !== route.path) {
            window.dispatchEvent(new Event("stilledev-legal-leave"));
        }
        reader.setAttribute("aria-busy", "true");
        try {
            const current = reader.firstElementChild;
            const main = current?.dataset.legalPath === route.path
                ? current
                : (await documentFor(route)).cloneNode(true);
            if (request !== token) return;
            if (method) saveEntry(state, url, method, scenePath);
            reveal(main, state, url.hash, reset ? 0 : positions.get(state.id));
        } catch {
            if (request === token) fallback(url);
        } finally {
            if (request === token) reader.removeAttribute("aria-busy");
        }
    }

    window.StilledevPolicy = { close, isOpen: () => active };

    async function restore() {
        const url = new URL(location.href);
        if (!routeFor(url.pathname)) {
            request++;
            if (active) dismiss(entry.contact);
            return;
        }
        const state = history.state?.stilledevLegal;
        await show(url, state || newEntry(0, false), state ? null : "replaceState");
    }

    if (direct) {
        const timer = setTimeout(() => {
            if (!active && routeFor(location.pathname)) fallback(new URL(location.href));
        }, 16000);
        const openDirect = () => {
            clearTimeout(timer);
            void restore();
        };
        if (window.StilledevContact) openDirect();
        else window.addEventListener("stilledev-scene-ready", openDirect, { once: true });
    }

    window.addEventListener("popstate", () => {
        if (!window.StilledevContact) return;
        if (closing) {
            const { onClosed } = closing;
            closing = undefined;
            if (routeFor(location.pathname)) replaceWithHome();
            onClosed?.();
        } else {
            void restore();
        }
    });

    document.addEventListener("keydown", event => {
        if (!active || event.defaultPrevented || event.key !== "Escape" ||
            document.querySelector("dialog[open], .cookie-panel:not([hidden])")) return;
        const menu = reader.querySelector(".legal-mobile-nav[open]");
        if (menu) {
            menu.open = false;
            menu.querySelector("summary")?.focus({preventScroll:true});
        } else close();
        event.preventDefault();
        event.stopPropagation();
    });

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest("a[href]");
        if (!link || link.origin !== location.origin || link.hasAttribute("download") ||
            (link.target && link.target !== "_self") || link.pathname.startsWith("/legal/read") ||
            !window.StilledevContact) return;
        if (link.hasAttribute("data-stilledev-credit")) {
            event.preventDefault();
            if (active) close();
            else window.StilledevContact.open();
            return;
        }
        if (!routeFor(link.pathname) || closing) return;

        event.preventDefault();
        const url = new URL(link.href);
        if (link.hasAttribute("data-legal-language") && active) url.hash = location.hash;
        if (url.href === location.href && active) {
            reader.querySelector(".legal-mobile-nav")?.removeAttribute("open");
            focusContent(url.hash);
            return;
        }
        if (active) {
            positions.set(entry.id, reader.scrollTop);
            void show(url, newEntry(entry.depth + 1, entry.contact), "pushState", undefined, true);
            return;
        }
        opener = link;
        previousTitle = document.title;
        const scenePath = location.pathname.slice(1);
        void show(url, newEntry(1, window.StilledevContact.isOpen()), "pushState", scenePath, true);
    });
})();
