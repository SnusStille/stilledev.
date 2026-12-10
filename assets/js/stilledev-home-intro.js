/**
 * Homepage statement.
 *
 * Shows "We build websites, software and AI solutions." once the cinematic
 * intro has settled, then steps out of the way as soon as the visitor starts
 * exploring. Purely additive: it never touches the 3D scene, scrolling or audio.
 */
(() => {
    const intro = document.querySelector("[data-home-intro]");
    if (!intro) return;

    const HOME_PATHS = ["/", "/index.html", ""];
    const onHome = () => HOME_PATHS.includes(location.pathname);

    // A direct visit to /work must never show the homepage statement.
    if (!onHome()) return;

    const IGNORE_TARGETS = ".cookie-panel, .stilledev-conversation, .stilledev-policy-reader";
    const startedAt = performance.now();

    let revealed = false;
    let dismissed = false;
    let armed = false;
    let routeWatch;

    const consentPending = () => {
        const panel = document.querySelector(".cookie-panel");
        return Boolean(panel && !panel.hidden);
    };

    const dismiss = event => {
        if (event?.target?.closest?.(IGNORE_TARGETS)) return;
        if (dismissed) return;
        dismissed = true;
        window.clearInterval(routeWatch);
        intro.removeAttribute("data-visible");
    };

    const reveal = () => {
        if (revealed || dismissed) return;
        if (!onHome()) {
            dismiss();
            return;
        }
        revealed = true;
        intro.setAttribute("data-visible", "true");
        // SPA navigation: hide if the visitor moves to another scene.
        routeWatch = window.setInterval(() => {
            if (!onHome()) dismiss();
        }, 800);
    };

    // Wait for the renderer and for the cookie question to be answered, then
    // let the opening camera move settle before speaking.
    const arm = () => {
        if (armed || dismissed) return;
        armed = true;
        window.setTimeout(reveal, 2600);
    };

    const poll = () => {
        if (revealed || dismissed) return;
        const elapsed = performance.now() - startedAt;
        const rendererUp = Boolean(document.querySelector("#Stage canvas"));
        const settled = (rendererUp && elapsed > 1200) || elapsed > 9000;
        if (settled && !consentPending()) {
            arm();
            return;
        }
        window.setTimeout(poll, 300);
    };
    poll();

    // Fade out on the first sign of exploration. Passive listeners only, so
    // scroll behaviour and the scene's own input handling stay untouched.
    for (const type of ["wheel", "touchstart"]) {
        window.addEventListener(type, dismiss, { passive: true, once: true });
    }
    window.addEventListener("keydown", event => {
        if (["ArrowDown", "PageDown", " ", "End"].includes(event.key)) dismiss(event);
    }, { passive: true });
    window.addEventListener("popstate", () => {
        if (!onHome()) dismiss();
    }, { passive: true });
})();
