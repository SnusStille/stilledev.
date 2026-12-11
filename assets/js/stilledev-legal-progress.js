// © 2026 Stilledev. All rights reserved.
// Reading progress and section tracking for the Legal Center.
//
// Two behaviours, both cheap:
//   1. A thin progress bar at the top of the reading column, so a reader on a
//      long policy can see where they are without opening the table of contents.
//   2. The table of contents marks the section currently in view.
//
// The scene swaps the reader's contents on every navigation and announces it
// with `stilledev-legal-content`, so all observers are torn down and rebuilt
// against the new node. Scroll work is batched in requestAnimationFrame and
// only writes when a value actually changes.

(() => {
    let teardown = null;

    function setup() {
        if (teardown) { teardown(); teardown = null; }

        const article = document.querySelector(".legal-article");
        if (!article) return;
        const sections = [...article.querySelectorAll(".legal-section[id]")];
        if (sections.length < 3) return;

        const reader = document.getElementById("stilledev-policy-reader");
        const inScene = Boolean(reader) && document.body.hasAttribute("data-policy-entry");
        const scroller = inScene ? reader : window;
        const reduce = matchMedia("(prefers-reduced-motion: reduce)");

        // ---- progress bar ------------------------------------------------
        let bar = document.querySelector(".legal-progress");
        if (bar) bar.remove();
        bar = document.createElement("div");
        bar.className = "legal-progress" + (reduce.matches ? "" : " legal-progress--animate");
        bar.setAttribute("aria-hidden", "true");
        const fill = document.createElement("span");
        fill.style.transform = "scaleX(0)";
        bar.append(fill);

        const shell = inScene ? reader : article.parentElement || document.body;
        shell.prepend(bar);

        // ---- active section ----------------------------------------------
        const tocLinks = new Map();
        for (const link of article.querySelectorAll('.legal-toc a[href^="#"]')) {
            tocLinks.set(link.getAttribute("href").slice(1), link);
        }
        let currentSection = null;

        const progress = () => {
            const rect = article.getBoundingClientRect();
            const view = inScene ? scroller.clientHeight : window.innerHeight;
            const top = inScene ? scroller.scrollTop : window.scrollY;
            const start = inScene
                ? top + rect.top - scroller.getBoundingClientRect().top
                : top + rect.top;
            const total = Math.max(1, article.offsetHeight - view * 0.6);
            return Math.min(1, Math.max(0, (top - start + view * 0.3) / total));
        };

        const update = () => {
            fill.style.transform = `scaleX(${progress().toFixed(4)})`;

            const view = inScene ? scroller.clientHeight : window.innerHeight;
            const line = view * 0.34;
            let active = sections[0];
            for (const section of sections) {
                const top = section.getBoundingClientRect().top;
                const held = inScene ? scroller.getBoundingClientRect().top : 0;
                if (top - held <= line) active = section;
                else break;
            }
            if (active.id === currentSection) return;
            currentSection = active.id;
            for (const [id, link] of tocLinks) {
                if (id === active.id) link.dataset.current = "true";
                else delete link.dataset.current;
            }
        };

        let queued = false;
        const onScroll = () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                update();
            });
        };

        const target = inScene ? reader : window;
        target.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });
        update();

        teardown = () => {
            target.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            bar.remove();
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setup, { once: true });
    } else {
        setup();
    }
    document.addEventListener("stilledev-legal-content", setup);
    window.addEventListener("pagehide", () => { if (teardown) teardown(); });
})();
