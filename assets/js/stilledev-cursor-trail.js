/* © 2026 Stilledev. All rights reserved.
 *
 * A small ring that follows the pointer a half-step behind it. One element,
 * one rAF loop, no listeners beyond move/leave, and nothing at all where
 * the platform says there is no fine pointer or the visitor asked for
 * reduced motion — the scene keeps its own cursor there, unchanged.
 *
 * It sits above the page chrome and below everything modal (the reveal
 * paints over it like everything else), and it never receives a pointer
 * event of its own: pointer-events none, so it cannot eat a click.
 */
(function () {
    "use strict";

    try {
        if (!window.matchMedia) return;
        if (!window.matchMedia("(pointer: fine)").matches) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    } catch (error) {
        return;
    }

    function start() {
        if (!document.body) return;

        var ring = document.createElement("div");
        ring.setAttribute("aria-hidden", "true");
        ring.style.cssText =
            "position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;" +
            "border:1px solid rgb(226 232 240 / 45%);border-radius:50%;" +
            "pointer-events:none;z-index:30;opacity:0;" +
            "transition:opacity .3s ease, width .2s ease, height .2s ease, margin .2s ease;" +
            "will-change:transform;";
        document.body.appendChild(ring);

        var targetX = -100, targetY = -100, x = -100, y = -100;
        var shown = false, raf = 0;

        function frame() {
            x += (targetX - x) * 0.18;
            y += (targetY - y) * 0.18;
            ring.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
            raf = window.requestAnimationFrame(frame);
        }

        document.addEventListener("pointermove", function (event) {
            if (event.pointerType && event.pointerType !== "mouse") return;
            targetX = event.clientX;
            targetY = event.clientY;
            if (!shown) {
                shown = true;
                x = targetX;
                y = targetY;
                ring.style.opacity = "1";
                if (!raf) raf = window.requestAnimationFrame(frame);
            }
        }, { passive: true });

        document.addEventListener("pointerleave", function () {
            shown = false;
            ring.style.opacity = "0";
        }, { passive: true });

        // Links press in: the ring tightens for a moment, so the click has
        // a shape. Purely visual; the element itself is never in the way.
        document.addEventListener("pointerover", function (event) {
            var t = event.target;
            var interactive = t && t.closest && t.closest("a,button,[role='button']");
            ring.style.width = interactive ? "14px" : "26px";
            ring.style.height = interactive ? "14px" : "26px";
            ring.style.margin = interactive ? "-7px 0 0 -7px" : "-13px 0 0 -13px";
        }, { passive: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
