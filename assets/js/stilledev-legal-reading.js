// © 2026 Stilledev. All rights reserved.
// Reading controls for the Legal Center: a paper/ink theme toggle and a
// three-step text size. Both are session-only on purpose.
//
// Nothing here writes to localStorage or sessionStorage. The Cookie Policy
// (section 4) is an exhaustive table of the four keys the site may write, and
// adding a fifth would make a published document inaccurate. Because the
// choice only has to survive the current document, in-memory state is enough —
// and it means a visitor who blocks all storage still gets both controls.
//
// In the scene the reader's markup is swapped on every navigation and the
// scene dispatches `stilledev-legal-content` when it does, so setup has to run
// again against the new node. The chosen settings survive that swap: they are
// held in module scope, not on the element.

(() => {
    const SIZES = ["m", "l", "xl"];
    const LABELS = {
        en: { theme: "Paper", themeOn: "Ink", size: "Text size", sizeName: { m: "Normal", l: "Large", xl: "Largest" } },
        sv: { theme: "Papper", themeOn: "Bläck", size: "Textstorlek", sizeName: { m: "Normal", l: "Stor", xl: "Störst" } },
    };

    let theme = "ink";
    let size = "m";

    const lang = () => (document.querySelector(".legal-main")?.lang === "sv" || document.documentElement.lang === "sv" ? "sv" : "en");

    const apply = (root, controls) => {
        const t = LABELS[lang()];
        root.dataset.legalTheme = theme === "paper" ? "light" : "dark";
        root.dataset.legalSize = size;
        if (theme === "paper") document.body.dataset.legalTheme = "light";
        else delete document.body.dataset.legalTheme;

        const themeButton = controls.querySelector(".legal-reading-toggle");
        const sizeButton = controls.querySelector(".legal-reading-size");
        if (themeButton) {
            themeButton.setAttribute("aria-pressed", String(theme === "paper"));
            themeButton.firstChild.textContent = theme === "paper" ? t.themeOn : t.theme;
            themeButton.setAttribute("aria-label", theme === "paper" ? t.themeOn : t.theme);
        }
        if (sizeButton) {
            sizeButton.setAttribute("aria-label", `${t.size}: ${t.sizeName[size]}`);
            sizeButton.dataset.size = size;
            sizeButton.title = `${t.size}: ${t.sizeName[size]}`;
        }
    };

    function setup() {
        const root = document.querySelector(".legal-main");
        if (!root || root.dataset.legalControls === "on") {
            // Already wired, but the palette may have been reset by a swap.
            const existing = root?.querySelector(".legal-reading-controls");
            if (root && existing) apply(root, existing);
            return;
        }
        root.dataset.legalControls = "on";
        const t = LABELS[lang()];

        const controls = document.createElement("div");
        controls.className = "legal-reading-controls";
        controls.setAttribute("role", "group");
        controls.setAttribute("aria-label", t.size);

        const themeButton = document.createElement("button");
        themeButton.type = "button";
        themeButton.className = "legal-reading-toggle";
        themeButton.setAttribute("aria-pressed", "false");
        themeButton.innerHTML = `<span>${t.theme}</span>`;

        const sizeButton = document.createElement("button");
        sizeButton.type = "button";
        sizeButton.className = "legal-reading-size";
        // A single button that cycles is more discoverable than a hidden select,
        // and keeps the toolbar to two controls on a phone.
        sizeButton.innerHTML = '<span aria-hidden="true">A</span><span class="legal-reading-size-mark" aria-hidden="true">A</span>';

        themeButton.addEventListener("click", () => {
            theme = theme === "ink" ? "paper" : "ink";
            apply(root, controls);
        });
        sizeButton.addEventListener("click", () => {
            size = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length];
            apply(root, controls);
        });

        controls.append(sizeButton, themeButton);

        const chrome = root.querySelector(".legal-chrome");
        if (chrome) {
            let right = chrome.querySelector(".legal-chrome-right");
            if (!right) {
                right = document.createElement("div");
                right.className = "legal-chrome-right";
                const languages = chrome.querySelector(".legal-languages");
                if (languages) right.append(languages);
                chrome.append(right);
            }
            right.append(controls);
        } else {
            controls.classList.add("legal-reading-controls--floating");
            root.prepend(controls);
        }

        apply(root, controls);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setup, { once: true });
    } else {
        setup();
    }
    // The scene replaces the reader body on every navigation.
    document.addEventListener("stilledev-legal-content", setup);
})();
