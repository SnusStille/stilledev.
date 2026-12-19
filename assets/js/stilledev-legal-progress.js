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

        const summary = article.querySelector(".legal-toc summary");
        if (summary && !summary.querySelector("[data-reading-duration]")) {
            const words = sections.reduce((n, section) => n + section.textContent.trim().split(/\s+/).length, 0);
            const duration = document.createElement("span");
            duration.dataset.readingDuration = "";
            const minutes = Math.max(1, Math.ceil(words / 220));
            duration.textContent = minutes + (article.closest('[lang="sv"]') ? " min läsning" : " min read");
            summary.append(duration);
        }

        const reader = document.getElementById("stilledev-policy-reader");
        const inScene = Boolean(reader && reader.contains(article));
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

        // The bar must not be appended to .legal-layout: that element is the
        // page grid (sidebar + article), so a new child becomes a grid item and
        // takes the first cell. That pushed the nav into the article column and
        // wrapped the article onto a second row, which read as the sidebar and
        // the document being in each other's place.
        //
        // In the scene the reader is the scroll container, so the bar is a
        // child of it and sticks to its top. On a reading page the page
        // scrolls, so the bar is positioned against the article instead.
        const shell = inScene ? reader : article;
        shell.prepend(bar);
        if (!inScene) bar.classList.add("legal-progress--page");

        // ---- active section ----------------------------------------------
        const tocLinks = new Map();
        for (const link of article.querySelectorAll('.legal-toc a[href*="#"]')) {
            const hash = new URL(link.href, location.href).hash.slice(1);
            if (hash) tocLinks.set(hash, link);
        }
        let currentSection = null, reading = null;

        const progress = (readerTop = 0) => {
            const rect = article.getBoundingClientRect();
            const view = inScene ? scroller.clientHeight : window.innerHeight;
            const top = inScene ? scroller.scrollTop : window.scrollY;
            const start = inScene
                ? top + rect.top - readerTop
                : top + rect.top;
            const total = Math.max(1, article.offsetHeight - view * 0.6);
            return Math.min(1, Math.max(0, (top - start + view * 0.3) / total));
        };

        const update = () => {
            if (inScene && reader.hidden) return;
            const held = inScene ? scroller.getBoundingClientRect().top : 0;
            fill.style.transform = `scaleX(${progress(held).toFixed(4)})`;

            const view = inScene ? scroller.clientHeight : window.innerHeight;
            const line = held + view * 0.34;
            let active = sections[0];
            for (const section of sections) {
                const top = section.getBoundingClientRect().top;
                if (top <= line) active = section;
                else break;
            }
            if (active.id === currentSection) return;
            if (reading) delete reading.dataset.reading;
            const previous=tocLinks.get(currentSection);
            if(previous){
                delete previous.dataset.current;
                previous.removeAttribute("aria-current");
            }
            reading=active;
            reading.dataset.reading="true";
            currentSection=active.id;
            const link=tocLinks.get(currentSection);
            if(link){
                link.dataset.current="true";
                link.setAttribute("aria-current","location");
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
        const sizeObserver = new ResizeObserver(onScroll);
        sizeObserver.observe(article);
        update();

        teardown = () => {
            target.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onScroll);
            sizeObserver.disconnect();
            bar.remove();
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setup, { once: true });
    } else {
        setup();
    }
    document.addEventListener("stilledev-legal-content", setup);
    window.addEventListener("pagehide", () => { if (teardown) { teardown(); teardown = null; } });
    window.addEventListener("pageshow", event => { if (event.persisted) setup(); });
})();
