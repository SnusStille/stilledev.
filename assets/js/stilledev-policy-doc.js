/**
 * Privacy Notice helpers.
 *
 * Works on the standalone page and inside the in-scene reader:
 *  - marks the section you are reading in the Contents list
 *  - copies the privacy email address with visible feedback
 */
(() => {
    const NAV_LINK_SELECTOR = '.privacy-layout nav a[href*="#"]';
    const SECTION_SELECTOR = "#privacy-document section[id]";

    let observer = null;
    let observed = new Set();


    // Reading progress for the standalone notice (the in-scene reader scrolls itself).
    const progress = (() => {
        const bar = document.createElement("div");
        bar.className = "privacy-progress";
        bar.setAttribute("aria-hidden", "true");
        const standalone = !document.querySelector("#stilledev-policy-reader");
        if (!standalone) return null;
        document.body.appendChild(bar);
        const update = () => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
        };
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        update();
        return bar;
    })();

    const setCurrent = id => {
        document.querySelectorAll(NAV_LINK_SELECTOR).forEach(link => {
            const hash = link.getAttribute("href").split("#")[1];
            if (hash === id) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
        });
    };

    const watch = root => {
        if (!root || !("IntersectionObserver" in window)) return;
        observer?.disconnect();
        observed = new Set();
        observer = new IntersectionObserver(
            entries => {
                const visible = entries
                    .filter(entry => entry.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
                if (visible) setCurrent(visible.target.id);
            },
            { root, rootMargin: "-10% 0px -60% 0px", threshold: [0.1, 0.4, 0.8] }
        );
        document.querySelectorAll(SECTION_SELECTOR).forEach(section => {
            observer.observe(section);
            observed.add(section);
        });
    };

    const attach = () => {
        const doc = document.querySelector("#privacy-document");
        if (!doc) return false;
        const sections = doc.querySelectorAll(SECTION_SELECTOR);
        if (!sections.length) return false;
        if (sections.length === observed.size) return true;
        // The in-scene reader scrolls itself; the standalone page scrolls the window.
        const reader = doc.closest(".stilledev-policy-reader");
        watch(reader || null);
        return true;
    };

    if (!attach()) {
        const mutations = new MutationObserver(() => {
            if (attach()) mutations.disconnect();
        });
        const host = document.getElementById("stilledev-policy-reader") || document.body;
        mutations.observe(host, { childList: true, subtree: true });
    }

    // Copy the address, because not every device has a mail app wired up.
    document.addEventListener("click", async event => {
        const button = event.target.closest?.("[data-copy-email]");
        if (!button) return;
        event.preventDefault();
        const address = button.dataset.copyEmail;
        let copied = false;
        try {
            await navigator.clipboard.writeText(address);
            copied = true;
        } catch {
            const field = document.createElement("textarea");
            field.value = address;
            field.setAttribute("readonly", "");
            field.style.position = "fixed";
            field.style.opacity = "0";
            document.body.appendChild(field);
            field.select();
            try {
                copied = document.execCommand("copy");
            } catch {
                copied = false;
            }
            field.remove();
        }
        const status = button.closest("section")?.querySelector("[data-copy-status]");
        const original = button.textContent;
        button.textContent = copied ? "Copied" : address;
        button.dataset.copied = copied ? "true" : "false";
        if (status) status.textContent = copied ? "info@stilledev.se is on your clipboard." : "";
        window.setTimeout(() => {
            button.textContent = original;
            delete button.dataset.copied;
        }, 2200);
    });
})();
