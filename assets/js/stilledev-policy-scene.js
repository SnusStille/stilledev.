(() => {
    if (window.StilledevContactBackdrop) return;

    const reader = document.querySelector("#stilledev-policy-reader");
    for (const type of ["wheel", "touchmove"]) {
        reader.addEventListener(type, event => event.stopPropagation(), { passive: true });
    }
    const parser = new DOMParser();
    let content;
    let active = false;
    let opening = false;
    let opener;
    let previousContact = false;
    let previousTitle = document.title;

    async function loadContent() {
        if (content) return;
        const response = await fetch("/privacy");
        if (!response.ok) throw new Error("Privacy Notice is unavailable");
        const document = parser.parseFromString(await response.text(), "text/html");
        const main = document.querySelector("main");
        if (!main?.querySelector(".privacy-title")) throw new Error("Privacy Notice is incomplete");
        main.querySelector("header")?.remove();
        const title = main.querySelector(".privacy-title");
        title.id = "stilledev-policy-title";
        title.tabIndex = -1;
        main.querySelectorAll('a[href^="#"]').forEach(link => {
            link.setAttribute("href", "/privacy" + link.getAttribute("href"));
        });
        main.querySelectorAll("[data-cookie-settings]").forEach(button => { button.hidden = false; });
        content = main;
        reader.append(content);
    }

    function reveal(hash = "") {
        active = true;
        reader.hidden = false;
        reader.scrollTop = 0;
        document.body.classList.add("stilledev-policy-open");
        window.StilledevContact.open();
        window.dispatchEvent(new Event("stilledev-policy-change"));
        reader.querySelector("h1").focus({ preventScroll: true });
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
        document.title = "Privacy Notice · Stilledev";
    }

    function dismiss() {
        active = false;
        reader.hidden = true;
        document.body.classList.remove("stilledev-policy-open");
        if (!previousContact) window.StilledevContact.close();
        window.dispatchEvent(new Event("stilledev-policy-change"));
        document.title = previousTitle;
        if (previousContact) opener?.focus();
        else document.querySelector('[aria-label="Contact"]')?.focus();
    }

    function close() {
        if (!active) return false;
        previousContact = false;
        dismiss();
        history.back();
        return true;
    }

    window.StilledevPolicy = { close, isOpen: () => active };

    window.addEventListener("popstate", event => {
        if (event.state?.stilledevPolicy && content && window.StilledevContact) reveal(location.hash);
        else if (active) dismiss();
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
        try {
            await loadContent();
            history.pushState({ ...history.state, stilledevPolicy: true }, "", link.pathname + link.hash);
            reveal(link.hash);
        } catch {
            location.assign(link.href);
        } finally {
            opening = false;
        }
    });
})();
