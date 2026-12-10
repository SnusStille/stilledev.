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
    const targets = document.querySelectorAll(".stilledev-signature, .stilledev-footer-links");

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
