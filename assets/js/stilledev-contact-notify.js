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

    var focusTimer;
    function focusWhenOpen() {
        window.clearTimeout(focusTimer);
        var attempts = 0;
        (function wait() {
            var open = document.body.classList.contains("stilledev-contact-open");
            var visible = form.offsetParent !== null;
            if (open && visible) {
                input.focus({ preventScroll: true });
                form.classList.add("contact-notify-pointed");
                input.addEventListener("input", function () {
                    form.classList.remove("contact-notify-pointed");
                }, { once: true });
                return;
            }
            attempts += 1;
            if (attempts <= 60) focusTimer = window.setTimeout(wait, 150);
        })();
    }

    function focusFromHash() {
        if (location.hash === "#notify") focusWhenOpen();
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

    function offerCalendar() {
        var clock = document.querySelector("[data-launch-time]");
        if (!clock) return;
        var start = new Date(clock.getAttribute("data-launch-time"));
        if (!Number.isFinite(start.getTime())) return;
        function utc(date) {
            return date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
        }
        var content = [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stilledev//Studio//EN",
            "BEGIN:VEVENT", "UID:release@stilledev.se", "DTSTAMP:" + utc(new Date()),
            "DTSTART:" + utc(start), "DURATION:PT15M", "SUMMARY:Stilledev launch",
            "URL:https://stilledev.se/", "END:VEVENT", "END:VCALENDAR", ""
        ].join("\r\n");
        var link = document.createElement("a");
        link.className = "launch-calendar";
        link.download = "stilledev.ics";
        link.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(content);
        link.textContent = "Add launch to calendar";
        form.appendChild(link);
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

        var signal = function (detail) {
            window.dispatchEvent(new CustomEvent("stilledev-signal", { detail: detail }));
        };
        signal("sending");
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
                signal("sent");
                remember("answered");
                form.setAttribute("data-complete", "");
                offerCalendar();
                setMessage(
                    body && body.already
                        ? "You’re already on the list."
                        : "You’re on the list. Your 10% is saved.",
                    "ok",
                );
                input.value = "";
                input.setAttribute("readonly", "readonly");
                button.textContent = "Added";
                button.disabled = true;
            })
            .catch(function (error) {
                window.clearTimeout(timer);
                signal("");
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
    window.addEventListener("stilledev-notify-request", focusWhenOpen);
})();
