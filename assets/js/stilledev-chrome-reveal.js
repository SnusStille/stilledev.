/**
 * Chrome reveal.
 *
 * The credit line in the bottom right and the Cookies / Policy controls in the
 * bottom left wait for the loading screen to clear and then fade up exactly like
 * the homepage statement in the bottom centre: 1.2s opacity plus a 10px rise.
 *
 * Purely additive. It never touches the 3D scene, scrolling, audio or routing.
 */
(() => {
    const root = document.documentElement;
    const intro = document.querySelector("[data-home-intro]");
    // The one footer replaced the old separate credit and Legal-link blocks.
    // Both selectors are kept so this keeps working on any page that still
    // renders the older markup for a moment during a transition.
    const targets = document.querySelectorAll(
        ".stilledev-site-footer, .stilledev-signature, .stilledev-footer-links",
    );

    root.classList.add("stilledev-chrome-pending");

    if (!targets.length) {
        root.classList.remove("stilledev-chrome-pending");
        return;
    }

    const startedAt = performance.now();
    let revealed = false;
    let armed = false;
    let armTimer;
    let observer;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reveal = () => {
        if (revealed) return;
        revealed = true;
        window.clearTimeout(armTimer);
        observer?.disconnect();
        // Marked on the element as well as the root: the footer's own rule
        // keys off either, so a page whose root class is reset by a route
        // change still ends up with the bar showing.
        targets.forEach(el => el.setAttribute("data-revealed", ""));
        root.classList.remove("stilledev-chrome-pending");
    };

    // Same beat as the homepage statement: wait for the renderer, let the
    // opening camera move settle, then come up.
    const arm = () => {
        if (armed || revealed) return;
        armed = true;
        armTimer = window.setTimeout(reveal, reducedMotion ? 400 : 2600);
    };

    const consentPending = () => {
        const panel = document.querySelector(".cookie-panel");
        return Boolean(panel && !panel.hidden);
    };

    const poll = () => {
        if (revealed) return;
        const elapsed = performance.now() - startedAt;
        const rendererUp = Boolean(document.querySelector("#Stage canvas"));
        const settled = (rendererUp && elapsed > 1200) || elapsed > 9000;
        if (settled && !consentPending()) {
            arm();
            return;
        }
        window.setTimeout(poll, 300);
    };

    // If the centre statement appears first, match it exactly.
    if (intro) {
        observer = new MutationObserver(() => {
            if (intro.getAttribute("data-visible") === "true") reveal();
        });
        observer.observe(intro, { attributes: true, attributeFilter: ["data-visible"] });
    }

    poll();
})();
