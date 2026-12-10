(() => {
    const reader = document.querySelector("#stilledev-policy-reader");
    const portfolio = document.querySelector("#stilledev-portfolio-reader");
    const frame = portfolio.querySelector("iframe");
    const routes = {
        privacy: /^\/(?:legal\/)?privacy\/?$/,
        portfolio: /^\/oliver-stille(?:\/project\/[a-z-]+)?\/?$/,
    };
    const animationTime = 1500;
    let active;
    let opening = false;
    let opener;
    let previousContact = false;
    let previousTitle = document.title;
    let closeTimer;
    let framePath;

    for (const type of ["wheel", "touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mousemove", "mouseup"]) {
        reader.addEventListener(type, event => event.stopPropagation(), { passive: true });
    }

    async function loadPrivacy() {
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

    function reveal(view, url, replay = false) {
        clearTimeout(closeTimer);
        const panel = view === "privacy" ? reader : portfolio;
        const other = view === "privacy" ? portfolio : reader;
        other.hidden = other.inert = true;
        active = view;
        panel.inert = false;
        panel.removeAttribute("data-leaving");
        panel.hidden = false;
        document.body.classList.add("stilledev-policy-open");
        document.body.classList.toggle("stilledev-portfolio-open", view === "portfolio");
        window.StilledevContact.open(replay);
        window.StilledevMusic?.setPortfolio(view === "portfolio");
        window.dispatchEvent(new Event("stilledev-policy-change"));

        if (view === "portfolio") {
            if (framePath !== url.pathname) {
                framePath = url.pathname;
                frame.src = framePath.replace("/oliver-stille", "/oliver-experience");
            }
            document.title = "Oliver Stille · Stilledev";
        } else {
            reader.scrollTop = 0;
            reader.querySelectorAll("[data-cookie-settings]").forEach(button => { button.hidden = false; });
            reader.querySelector("h1").focus({ preventScroll: true });
            if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
            document.title = "Privacy Notice · Stilledev";
        }
    }

    function dismiss() {
        const panel = active === "portfolio" ? portfolio : reader;
        if (active === "portfolio") {
            frame.contentWindow?.postMessage({ type: "stilledev-portfolio-hidden" }, location.origin);
        }
        active = undefined;
        panel.inert = true;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            panel.hidden = true;
        } else {
            panel.setAttribute("data-leaving", "");
            closeTimer = setTimeout(() => { panel.hidden = true; }, animationTime);
        }
        document.body.classList.remove("stilledev-policy-open", "stilledev-portfolio-open");
        window.StilledevMusic?.setPortfolio(false);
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

    function home() {
        if (!active) return;
        previousContact = false;
        dismiss();
        history.replaceState(null, "", "/");
        window.StilledevContact?.home?.();
    }

    function openPortfolio() {
        if (!window.StilledevContact) return false;
        if (active === "portfolio") return true;
        const url = new URL("/oliver-stille", location.href);
        previousContact = window.StilledevContact.isOpen();
        previousTitle = document.title;
        history.pushState({ ...history.state, stilledevPolicy: true, stilledevScenePath: location.pathname.slice(1) }, "", url);
        reveal("portfolio", url, previousContact);
        return true;
    }

    window.StilledevPolicy = { close, home, openPortfolio, isOpen: () => Boolean(active), isPortfolio: () => active === "portfolio" };

    const direct = document.body.hasAttribute("data-portfolio-entry") ? "portfolio"
        : document.body.hasAttribute("data-policy-entry") ? "privacy" : null;
    if (direct) {
        const timer = setTimeout(() => {
            if (!active) {
                const fallback = direct === "privacy" ? "/privacy/read" + location.hash : "/oliver-stille/basic";
                location.replace(fallback);
            }
        }, 25000);
        const openDirect = () => {
            clearTimeout(timer);
            previousTitle = "Stilledev · Creative Digital Experiences";
            reveal(direct, new URL(location.href));
        };
        if (window.StilledevContact) openDirect();
        else window.addEventListener("stilledev-scene-ready", openDirect, { once: true });
    }

    window.addEventListener("popstate", event => {
        if (!window.StilledevContact) return;
        const url = new URL(location.href);
        const view = Object.keys(routes).find(key => routes[key].test(url.pathname));
        if (view && (event.state?.stilledevPolicy || direct === view) && (view === "portfolio" || reader.querySelector("main"))) {
            reveal(view, url, window.StilledevContact.isOpen());
        } else if (active) dismiss();
    });

    window.addEventListener("message", event => {
        if (active !== "portfolio" || event.origin !== location.origin || event.source !== frame.contentWindow) return;
        if (event.data?.type === "stilledev-portfolio-route" && routes.portfolio.test(event.data.path)) {
            framePath = event.data.path;
            history.replaceState(history.state, "", framePath);
        } else if (event.data?.type === "stilledev-portfolio-home") {
            home();
        } else if (event.data?.type === "stilledev-portfolio-contact") {
            previousContact = true;
            dismiss();
            history.replaceState(null, "", "/?contact=1");
        } else if (event.data?.type === "stilledev-portfolio-media") {
            window.StilledevMusic?.setForegroundMedia(event.data.playing === true);
        }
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
        const view = Object.keys(routes).find(key => routes[key].test(link.pathname));
        if (!view || !window.StilledevContact) return;

        event.preventDefault();
        if (active === view && view === "privacy") {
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
        const stilledevScenePath = history.state?.stilledevScenePath ?? location.pathname.replace(/^\//, "");
        try {
            if (view === "privacy") await loadPrivacy();
            history.pushState({ ...history.state, stilledevPolicy: true, stilledevScenePath }, "", link.pathname + link.hash);
            reveal(view, new URL(link.href), previousContact);
        } catch {
            location.assign(link.href);
        } finally {
            opening = false;
        }
    });
})();
