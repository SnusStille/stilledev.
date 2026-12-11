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
        if (narrow) window.setTimeout(() => dismiss(), 9000);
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

    // On a phone the corner card and this statement want the same band of the
    // screen, and the card is the one with something to click. The statement
    // has the first nine seconds to itself, then steps aside so the card can
    // arrive. On a wide screen there is no conflict and it stays until the
    // visitor moves, which is what it has always done.
    const narrow = window.matchMedia("(max-width: 700px)").matches;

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

    // Fade out on the first sign of exploration.
    //
    // This used to listen for `touchstart`, which is the wrong event on a
    // phone: the statement stayed on screen through the whole swipe and only
    // went away if the finger happened to land somewhere it was listening. The
    // scene scrolls a real element — .FXScroll carries overflow-y: scroll — so
    // a scroll event is the honest signal, and it fires on every device the
    // moment movement begins. `touchstart` is kept only as an early hint.
    const onScroll = () => dismiss();
    for (const type of ["wheel", "touchmove"]) {
        window.addEventListener(type, dismiss, { passive: true, once: true });
    }
    // Capture, because scroll does not bubble out of the scene's container.
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });

    // Anything that can move the scene counts as exploring, including the
    // keyboard and a drag on the canvas.
    for (const type of ["pointerdown", "touchstart"]) {
        window.addEventListener(type, dismiss, { passive: true, once: true });
    }
    window.addEventListener("keydown", event => {
        if (["ArrowDown", "PageDown", " ", "End"].includes(event.key)) dismiss(event);
    }, { passive: true });
    window.addEventListener("popstate", () => {
        if (!onHome()) dismiss();
    }, { passive: true });
})();
