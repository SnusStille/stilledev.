(() => {

    const reader = document.querySelector("#stilledev-policy-reader");
    for (const type of ["wheel", "touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mousemove", "mouseup"]) {
        reader.addEventListener(type, event => event.stopPropagation(), { passive: true });
    }

    const direct = document.body.hasAttribute("data-policy-entry");
    let active = false;
    let opening = false;
    let opener;
    let previousContact = false;
    let previousTitle = document.title;
    let closeTimer;

    async function loadContent() {
        if (reader.querySelector("main")) return;
        const response = await fetch("/privacy.html");
        if (!response.ok) throw new Error("Privacy Notice is unavailable");
        const document = new DOMParser().parseFromString(await response.text(), "text/html");
        const main = document.querySelector("main");
        const title = main?.querySelector(".privacy-title");
        if (!title) throw new Error("Privacy Notice is incomplete");

        main.querySelector("header")?.remove();
        title.id = "stilledev-policy-title";
        title.tabIndex = -1;
        main.querySelectorAll('a[href^="#"]').forEach(link => {
            link.setAttribute("href", "/privacy" + link.getAttribute("href"));
        });
        reader.append(main);
    }

    function reveal(hash = "", replay = false) {
        clearTimeout(closeTimer);
        active = true;
        reader.inert = false;
        reader.removeAttribute("data-leaving");
        reader.hidden = false;
        reader.scrollTop = 0;
        reader.querySelectorAll("[data-cookie-settings]").forEach(button => { button.hidden = false; });
        document.body.classList.add("stilledev-policy-open");
        window.StilledevContact.open(replay);
        window.dispatchEvent(new Event("stilledev-policy-change"));
        reader.querySelector("h1").focus({ preventScroll: true });
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
        document.title = "Privacy Notice · Stilledev";
    }

    function dismiss() {
        active = false;
        reader.inert = true;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            reader.hidden = true;
        } else {
            reader.setAttribute("data-leaving", "");
            closeTimer = setTimeout(() => { reader.hidden = true; }, 1500);
        }
        document.body.classList.remove("stilledev-policy-open");
        if (!previousContact) window.StilledevContact.close();
        window.dispatchEvent(new Event("stilledev-policy-change"));
        document.title = previousTitle;
        if (previousContact) opener?.focus();
        else document.querySelector('[aria-label="Contact"]')?.focus();
    }

    function close(onClosed) {
        if (!active) return false;
        previousContact = false;
        const navigated = history.state?.stilledevPolicy;
        dismiss();
        if (navigated) {
            if (onClosed) window.addEventListener("popstate", onClosed, { once: true });
            history.back();
        } else {
            history.replaceState(history.state, "", "/");
            onClosed?.();
        }
        return true;
    }

    window.StilledevPolicy = { close, isOpen: () => active };

    if (direct) {
        const timer = setTimeout(() => {
            if (!active) location.replace("/privacy/read" + location.hash);
        }, 25000);
        const openDirect = () => {
            clearTimeout(timer);
            previousTitle = "Stilledev · Creative Digital Experiences";
            reveal(location.hash);
        };
        if (window.StilledevContact) openDirect();
        else window.addEventListener("stilledev-scene-ready", openDirect, { once: true });
    }

    window.addEventListener("popstate", event => {
        if (event.state?.stilledevPolicy && reader.querySelector("main") && window.StilledevContact) {
            reveal(location.hash, window.StilledevContact.isOpen());
        } else if (active) dismiss();
    });

    document.addEventListener("click", async event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest("a[href]");
        if (!link || link.origin !== location.origin) return;
        if (link.hasAttribute("data-stilledev-credit") && window.StilledevContact) {
            event.preventDefault();
            if (active) close();
            else window.StilledevContact.open();
            return;
        }
        if (link.pathname !== "/privacy" || !window.StilledevContact) return;

        event.preventDefault();
        if (active) {
            if (link.hash) {
                history.replaceState(history.state, "", link.pathname + link.hash);
                document.getElementById(link.hash.slice(1))?.scrollIntoView();
            }
            return;
        }
        if (opening) return;
        opening = true;
        opener = link;
        previousContact = window.StilledevContact.isOpen();
        previousTitle = document.title;
        const stilledevScenePath = location.pathname.replace(/^\//, "");
        try {
            await loadContent();
            history.pushState({ ...history.state, stilledevPolicy: true, stilledevScenePath }, "", link.pathname + link.hash);
            reveal(link.hash, previousContact);
        } catch {
            location.assign(link.href);
        } finally {
            opening = false;
        }
    });
})();
