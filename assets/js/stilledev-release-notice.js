/* © 2026 Stilledev. All rights reserved.
 *
 * The release reminder, as a corner card.
 *
 * It used to be a modal: a scrim over the whole viewport and a panel in the
 * middle of it. That is the wrong shape for what it asks. It is a reminder,
 * not an interruption, and a reminder that blacks out the thing it is
 * reminding you about is a nuisance. It also arrived on top of the loading
 * screen, so the first thing a visitor saw was a dialog over a scene that had
 * not drawn yet.
 *
 * What it is now: a small card in the top left, on its own, arriving after the
 * scene has settled. It never covers the scene's own type, because the top left
 * is the one part of this layout nothing else uses — the mark is centred, the
 * nav is top right, the statement is bottom centre, and the contact column is
 * bottom left. It says one thing and offers one link. The address field lives
 * on the contact view, which is where a visitor is already being asked for
 * things.
 *
 * Rules it follows:
 *
 *   - Once per visitor. Answered or dismissed, remembered; a dismissal is
 *     re-offered after thirty days.
 *   - Never for a signed-in developer, never on the Legal Center, never on a
 *     page that is not the studio home.
 *   - Never during the loading screen, and never on top of the cookie question.
 *   - It can be closed, it never traps focus, and it never blocks a click
 *     outside itself, because there is nothing to block: the card is small.
 */

(function () {
    "use strict";

    if (window.__stilledevReleaseNotice) return;
    window.__stilledevReleaseNotice = { loaded: true };

    var KEY = "stilledev.releaseNotice.v1";
    var root = null;

    function storage(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            // Private mode, or storage disabled. Treat as "not yet answered".
            return null;
        }
    }

    function remember(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
            /* The card still closes; it will be offered again next visit. */
        }
    }

    function answered() {
        return storage(KEY) === "answered";
    }

    function dismissedRecently() {
        if (storage(KEY) !== "dismissed") return false;
        var at = Number(storage(KEY + ".at") || 0);
        if (!at) return false;
        return Date.now() - at < 30 * 86400000;
    }

    function markup() {
        return '' +
            '<aside class="release-card" hidden aria-labelledby="release-card-title">' +
                '<button class="release-card-close" type="button" data-close aria-label="Dismiss">' +
                    '<span aria-hidden="true"></span>' +
                '</button>' +
                '<p class="release-card-eyebrow">Opening 01-01-27</p>' +
                '<h2 class="release-card-title" id="release-card-title">Be first when it opens.</h2>' +
                '<a class="release-card-action" href="/?contact=1#notify">' +
                    'Notify me<span aria-hidden="true">→</span>' +
                '</a>' +
            '</aside>';
    }

    function open() {
        if (!root) return;
        if (contactOpen()) return;
        root.removeAttribute("hidden");
        document.documentElement.setAttribute("data-release-card-open", "true");
        // The card fades itself in from CSS; setting the state on the next
        // frame means the transition runs instead of being skipped.
        window.requestAnimationFrame(function () {
            root.setAttribute("data-visible", "true");
        });
    }

    function close(remembered) {
        if (!root) return;
        root.removeAttribute("data-visible");
        if (remembered) {
            remember(KEY, "dismissed");
            remember(KEY + ".at", String(Date.now()));
        }
        window.setTimeout(function () {
            if (root) root.setAttribute("hidden", "");
            document.documentElement.removeAttribute("data-release-card-open");
        }, 500);
    }

    function escape(event) {
        if (event.key !== "Escape") return;
        if (!root || root.hasAttribute("hidden")) return;
        close(true);
    }

    function bind() {
        var closers = root.querySelectorAll("[data-close]");
        for (var i = 0; i < closers.length; i++) {
            closers[i].addEventListener("click", function () { close(true); });
        }
        // Following the link is an answer of sorts: it means the visitor went
        // to leave an address. Do not re-ask on the way back.
        var action = root.querySelector(".release-card-action");
        if (action) action.addEventListener("click", function () { remember(KEY, "answered"); });
        document.addEventListener("keydown", escape);

        var watch = new MutationObserver(function () {
            if (!contactOpen() || !root || root.hasAttribute("hidden")) return;
            root.removeAttribute("data-visible");
            window.setTimeout(function () {
                if (root) root.setAttribute("hidden", "");
                document.documentElement.removeAttribute("data-release-card-open");
            }, 400);
        });
        watch.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    // The contact view carries the same offer, in the place where the address is
    // actually typed. A card pointing at it while it is open would be an arrow
    // pointing at itself, and on a phone it would sit on the contact column.
    function contactOpen() {
        return document.body.classList.contains("stilledev-contact-open");
    }

    function shouldShow() {
        // The studio home only. The card is about this page's release, and the
        // profile and the Legal Center are not the place for it.
        var path = location.pathname;
        if (path !== "/" && path !== "/index.html" && path !== "") return false;
        if (document.body.hasAttribute("data-policy-entry")) return false;
        if (document.body.hasAttribute("data-admin")) return false;
        if (contactOpen()) return false;
        if (answered() || dismissedRecently()) return false;
        if (document.cookie.indexOf("stilledev_dev=") !== -1) return false;
        return true;
    }

    function consentPending() {
        var panel = document.querySelector(".cookie-panel");
        return Boolean(panel && !panel.hidden);
    }

    function start() {
        if (!shouldShow()) return;

        var wrapper = document.createElement("div");
        wrapper.innerHTML = markup();
        root = wrapper.firstChild;
        document.body.appendChild(root);
        bind();

        // Wait for the scene, then a beat. The scene announces itself by
        // dropping `stilledev-chrome-pending`; waiting for that rather than for
        // a timer is what keeps the card off the loading screen.
        // The statement in the middle of the page and this card are both
        // asking for the same thirty seconds of attention, and on a phone they
        // would land in the same corner of the screen. The statement goes
        // first; the card waits until it has stepped aside, or until it has
        // clearly had its moment, whichever comes first.
        // On a wide screen the card is in a corner nothing else uses, so it can
        // come up as soon as the scene is there. On a phone it lands in the
        // bottom right, which the statement also wants — so there it waits for
        // the statement to step aside, and gives up waiting after a while so a
        // visitor who never scrolls is still told.
        var narrow = window.matchMedia("(max-width: 700px)").matches;
        var started = performance.now();
        var attempts = 0;
        (function wait() {
            var pending = document.documentElement.classList.contains("stilledev-chrome-pending");
            var waited = performance.now() - started;
            var intro = document.querySelector("[data-home-intro]");
            var introUp = Boolean(intro && intro.getAttribute("data-visible") === "true");
            var sceneUp = (!pending && !consentPending()) || waited > 20000;
            // The statement retires itself on a phone after nine seconds (see
            // stilledev-home-intro.js). Until it has, this waits: two messages
            // in one corner is not a sequence, it is a collision.
            var statementHasHadItsTurn = !narrow || !introUp || waited > 12000;
            if (sceneUp && statementHasHadItsTurn) {
                window.setTimeout(open, 400);
                return;
            }
            attempts += 1;
            if (attempts > 460) return;
            window.setTimeout(wait, 100);
        })();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
