/* © 2026 Stilledev. All rights reserved.
 *
 * The contact view's email field.
 *
 * One job: take an address, send it to /api/signup, say what happened. It sits
 * in the contact column because that is where a visitor is already being asked
 * for things, and because the reminder card in the corner should be able to
 * point here rather than carry a form of its own.
 *
 * The copy is the offer: ten percent off the first project, one email on the
 * day it opens. That is a promise made in two places (this note and the card's
 * link), so it is written once here and nowhere near an email template.
 *
 * It never blocks: a failure says so in place, the field keeps what was typed,
 * and the visitor can always copy the address instead.
 */

(function () {
    "use strict";

    var form = document.querySelector(".contact-notify");
    if (!form) return;

    var input = form.querySelector(".contact-notify-input");
    var button = form.querySelector(".contact-notify-submit");
    var message = form.querySelector(".contact-notify-message");
    var honeypot = form.querySelector(".contact-notify-honeypot");
    var busy = false;

    // The card in the corner links here with #notify. Focus the field, but only
    // once the contact view has actually opened — firing on load would scroll
    // the scene while it is still settling.
    function focusFromHash() {
        if (location.hash !== "#notify") return;
        var attempts = 0;
        (function wait() {
            var open = document.body.classList.contains("stilledev-contact-open");
            var visible = form.offsetParent !== null;
            if ((open && visible) || attempts > 60) {
                if (input) {
                    input.focus({ preventScroll: true });
                    // The arrow: the label grows a ↓ aimed at the field that
                    // takes the address, and it leaves on the first keystroke.
                    form.classList.add("contact-notify-pointed");
                    input.addEventListener("input", function () {
                        form.classList.remove("contact-notify-pointed");
                    }, { once: true });
                }
                return;
            }
            attempts += 1;
            window.setTimeout(wait, 150);
        })();
    }

    function setMessage(text, tone) {
        if (!message) return;
        message.textContent = text;
        message.setAttribute("data-tone", tone || "quiet");
    }

    function remember(value) {
        try {
            window.localStorage.setItem("stilledev.releaseNotice.v1", value);
        } catch (error) {
            /* The form still worked; it will be offered again next visit. */
        }
    }

    function submit(event) {
        event.preventDefault();
        if (busy) return;

        var email = (input.value || "").trim();
        if (!email) {
            setMessage("An address is needed to send you anything.", "warn");
            input.focus();
            return;
        }

        busy = true;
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
                source: "contact-view",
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
                remember("answered");
                setMessage(
                    body && body.already
                        ? "You are already on the list. See you on 01-01-27."
                        : "Done. One email on 01-01-27, and the ten percent is yours.",
                    "ok",
                );
                input.value = "";
                input.setAttribute("readonly", "readonly");
                button.textContent = "Added";
                button.disabled = true;
            })
            .catch(function (error) {
                window.clearTimeout(timer);
                busy = false;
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

    form.addEventListener("submit", submit);
    focusFromHash();
    window.addEventListener("hashchange", focusFromHash);
})();
