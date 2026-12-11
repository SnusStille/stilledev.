/* © 2026 Stilledev. All rights reserved.
 *
 * The release notice.
 *
 * Shown once per visitor, on the first thing they land on, and never again
 * until they clear their storage. It asks for one thing: an email address, so
 * that the person can be told the site has opened.
 *
 * Rules it follows:
 *
 *   - It never appears to somebody who has already answered, dismissed it, or
 *     is a signed-in developer. Asking the owner for their own email is noise.
 *   - It never appears on the Legal Center, which must stay public and readable
 *     without anything in the way.
 *   - It does not block the page after closing, and it can be dismissed with
 *     Escape or by clicking outside.
 *   - It waits for the scene, like everything else, so it cannot be the first
 *     thing on a loading screen.
 *   - If the network is down, the form says so and the visitor can still close
 *     it. A failed signup is never a trap.
 */

(function () {
    "use strict";

    if (window.__stilledevReleaseNotice) return;
    window.__stilledevReleaseNotice = { loaded: true };

    var KEY = "stilledev.releaseNotice.v1";
    var root = null;
    var state = { submitted: false };

    function storage(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            // Private mode, or storage disabled. Treat as "not yet answered" but
            // remember in memory so it cannot reappear on the same page view.
            return storage._memory && storage._memory[key] ? storage._memory[key] : null;
        }
    }

    function remember(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
            storage._memory = storage._memory || {};
            storage._memory[key] = value;
        }
    }

    function optedOut() {
        return storage(KEY) === "answered" || storage(KEY) === "dismissed";
    }

    function markAnswered() {
        remember(KEY, "answered");
    }

    function markDismissed() {
        // A dismissal is remembered for thirty days rather than forever: the
        // visitor said "not now", not "never". After that the reminder is worth
        // offering again — the release is the whole point of the site.
        remember(KEY, "dismissed");
        remember(KEY + ".at", String(Date.now()));
    }

    function dismissedRecently() {
        if (storage(KEY) !== "dismissed") return false;
        var at = Number(storage(KEY + ".at") || 0);
        if (!at) return false;
        return Date.now() - at < 30 * 86400000;
    }

    function markup() {
        return '' +
            '<div class="release-notice" hidden>' +
                '<div class="release-notice-scrim" data-close></div>' +
                '<div class="release-notice-panel" role="dialog" aria-modal="true" aria-labelledby="release-notice-title">' +
                    '<p class="release-notice-eyebrow">Stilledev</p>' +
                    '<h2 class="release-notice-title" id="release-notice-title">' +
                        'The next chapter begins <span>01-01-27</span>' +
                    '</h2>' +
                    '<p class="release-notice-copy">' +
                        'Leave an address and we will tell you the day it opens. One message, nothing else.' +
                    '</p>' +
                    '<form class="release-notice-form" novalidate>' +
                        '<label class="release-notice-label" for="release-notice-email">Email</label>' +
                        '<div class="release-notice-row">' +
                            '<input class="release-notice-input" id="release-notice-email" name="email" ' +
                                'type="email" inputmode="email" autocomplete="email" spellcheck="false" ' +
                                'placeholder="name@example.com" required>' +
                            '<button class="release-notice-submit" type="submit">Notify me</button>' +
                        '</div>' +
                        '<input class="release-notice-honeypot" name="company" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
                        '<p class="release-notice-message" role="status" aria-live="polite"></p>' +
                    '</form>' +
                    '<button class="release-notice-close" type="button" data-close aria-label="Close">' +
                        'Not now' +
                    '</button>' +
                '</div>' +
            '</div>';
    }

    function setMessage(text, tone) {
        var node = root.querySelector(".release-notice-message");
        if (!node) return;
        node.textContent = text;
        node.setAttribute("data-tone", tone || "quiet");
    }

    function open() {
        root.removeAttribute("hidden");
        // Focus the field, but only after the panel is visible, so the browser
        // does not scroll anything while laying out.
        window.setTimeout(function () {
            var input = root.querySelector(".release-notice-input");
            if (input && document.activeElement !== input) input.focus({ preventScroll: true });
        }, 420);
        root.querySelector(".release-notice-panel").setAttribute("data-open", "true");
    }

    function close(remembered) {
        root.setAttribute("hidden", "");
        var panel = root.querySelector(".release-notice-panel");
        if (panel) panel.removeAttribute("data-open");
        if (remembered) markDismissed();
    }

    function submit(event) {
        event.preventDefault();
        if (state.submitted) return;

        var input = root.querySelector(".release-notice-input");
        var button = root.querySelector(".release-notice-submit");
        var honeypot = root.querySelector(".release-notice-honeypot");
        var email = (input.value || "").trim();

        if (!email) {
            setMessage("An address is needed to send you anything.", "warn");
            input.focus();
            return;
        }

        state.submitted = true;
        button.disabled = true;
        setMessage("Sending…", "quiet");

        var controller = new AbortController();
        var timer = window.setTimeout(function () { controller.abort(); }, 8000);

        fetch("/api/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
            body: JSON.stringify({
                email: email,
                company: honeypot ? honeypot.value : "",
                referrer: document.referrer || location.href,
                locale: (navigator.language || "").slice(0, 12),
                source: "release-notice",
            }),
        })
            .then(function (response) {
                window.clearTimeout(timer);
                return response.json().catch(function () { return {}; }).then(function (body) {
                    if (!response.ok) {
                        var error = new Error(body.error || ("HTTP " + response.status));
                        error.status = response.status;
                        throw error;
                    }
                    return body;
                });
            })
            .then(function (body) {
                markAnswered();
                setMessage(
                    body && body.already
                        ? "You are already on the list. See you on 01-01-27."
                        : "Done. We will write once, on the day it opens.",
                    "ok",
                );
                input.value = "";
                input.setAttribute("readonly", "readonly");
                button.textContent = "Added";
                window.setTimeout(function () { close(false); }, 3200);
            })
            .catch(function (error) {
                window.clearTimeout(timer);
                state.submitted = false;
                button.disabled = false;
                setMessage(
                    error.status === 429
                        ? "Too many attempts. Try again in a few minutes."
                        : error.status === 400
                            ? "That does not look like an email address."
                            : "Could not send right now. Try again in a moment.",
                    "warn",
                );
            });
    }

    function escape(event) {
        if (event.key !== "Escape") return;
        if (!root || root.hasAttribute("hidden")) return;
        close(true);
    }

    function bind() {
        root.querySelector(".release-notice-form").addEventListener("submit", submit);
        var closers = root.querySelectorAll("[data-close]");
        for (var i = 0; i < closers.length; i++) {
            closers[i].addEventListener("click", function () { close(true); });
        }
        document.addEventListener("keydown", escape);
    }

    function shouldShow() {
        if (document.body.hasAttribute("data-policy-entry")) return false;
        if (document.body.hasAttribute("data-admin")) return false;
        if (optedOut() || dismissedRecently()) return false;

        // A signed-in developer does not need to be asked for their own address.
        if (document.cookie.indexOf("stilledev_dev=") !== -1) return false;

        return true;
    }

    function start() {
        if (!shouldShow()) return;

        var wrapper = document.createElement("div");
        wrapper.innerHTML = markup();
        root = wrapper.firstChild;
        document.body.appendChild(root);
        bind();

        // Wait for the scene, then a beat: the loading screen must finish
        // first, and the invitation should arrive after the site has introduced
        // itself rather than on top of it.
        var attempts = 0;
        (function wait() {
            var pending = document.documentElement.classList.contains("stilledev-chrome-pending");
            if (!pending) {
                window.setTimeout(open, 1600);
                return;
            }
            attempts += 1;
            if (attempts > 400) return;
            window.setTimeout(wait, 100);
        })();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
