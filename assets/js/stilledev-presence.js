/* © 2026 Stilledev. All rights reserved.
 *
 * The live half of the contact column: is Oliver at the desk, and how long
 * does a reply usually take.
 *
 * The presence itself is the admin panel, and nothing else: opening the panel
 * is the honest signal that someone is there, shutting it down is the honest
 * signal that they left — the panel says so on its way out, so the dot can
 * turn grey at once instead of five minutes late. What this draws is only
 * what the server knows: the state, the moment the desk was last occupied
 * ("Last active …"), and the measured reply average. When there is nothing
 * true to say, the column stays hidden rather than guessing.
 *
 * Two requests, both cheap and both quiet:
 *
 *   POST /api/visit   { presence: true, visitor, path, referrer }
 *       A heartbeat every twenty seconds while the tab is visible. The id is
 *       made here and kept in sessionStorage, so the server stores no IP and
 *       sets no cookie, and closing the tab ends it.
 *
 *   GET  /api/config
 *       The public presence the server computes from the desk's rows, plus
 *       the measured reply average. The same endpoint the pre-launch clock
 *       already polls, so this costs no new function.
 *
 * Nothing here is allowed to break the page. A failed heartbeat is silent, a
 * failed read leaves the column as it was, and the whole file stands down for
 * Do Not Track or Global Privacy Control — the same rule the visit counter
 * follows, because a live count is still counting.
 */

(function () {
    "use strict";

    if (window.__stilledevPresence) return;
    window.__stilledevPresence = { started: true };

    var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    if (dnt === "1" || dnt === "yes") return;
    if (navigator.globalPrivacyControl === true) return;
    if (location.pathname === "/admin" || location.pathname.indexOf("/admin/") === 0) return;

    var HEARTBEAT_MS = 20000;
    var STATUS_MS = 30000;
    var panel = document.querySelector("[data-presence]");
    var dot = document.querySelector("[data-presence-dot]");
    var label = document.querySelector("[data-presence-label]");
    var activity = document.querySelector("[data-presence-activity]");
    var reply = document.querySelector("[data-presence-reply]");
    var beatTimer = null;
    var statusTimer = null;

    function visitorId() {
        var key = "stilledev:presence";
        var value = "";
        try { value = sessionStorage.getItem(key) || ""; } catch (error) { value = ""; }
        if (/^[A-Za-z0-9_-]{8,80}$/.test(value)) return value;

        value = "";
        try {
            if (window.crypto && typeof window.crypto.randomUUID === "function") {
                value = window.crypto.randomUUID();
            } else if (window.crypto && typeof window.crypto.getRandomValues === "function") {
                var bytes = new Uint8Array(16);
                window.crypto.getRandomValues(bytes);
                value = Array.prototype.map.call(bytes, function (byte) {
                    return ("0" + byte.toString(16)).slice(-2);
                }).join("");
            }
        } catch (error) { value = ""; }
        if (!/^[A-Za-z0-9_-]{8,80}$/.test(value)) {
            value = "tab-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
        }
        try { sessionStorage.setItem(key, value); } catch (error) { /* storage blocked is fine */ }
        return value;
    }

    var visitor = visitorId();

    function heartbeat() {
        if (document.hidden) return;
        var body = JSON.stringify({
            presence: true,
            visitor: visitor,
            path: location.pathname,
            referrer: document.referrer || "",
        });
        try {
            if (navigator.sendBeacon) {
                var blob = new Blob([body], { type: "application/json" });
                if (navigator.sendBeacon("/api/visit", blob)) return;
            }
        } catch (error) { /* fall through to fetch */ }
        try {
            fetch("/api/visit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: body,
                credentials: "same-origin",
                keepalive: true,
                cache: "no-store",
            }).catch(function () { /* silence is the contract */ });
        } catch (error) { /* silence is the contract */ }
    }

    function formatMinutes(minutes) {
        var value = Number(minutes);
        if (!isFinite(value) || value < 0) return "";
        if (value < 1) return "under a minute";
        if (value < 60) return Math.round(value) + " min";
        var hours = value / 60;
        if (hours < 24) return (hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours)) + " h";
        var days = hours / 24;
        return (days < 10 ? Math.round(days * 10) / 10 : Math.round(days)) + " d";
    }

    var WORDS = {
        online: "Stille is online",
        idle: "Stille is away",
        offline: "Stille is offline",
    };

    /* When the desk was last occupied, in words a person would use: a moment
     * ago while it is fresh, a clock time once it is history. The viewer's own
     * clock, because "today at 14:32" is a fact about their afternoon as much
     * as about the studio's. */
    function formatLastActive(lastSeen) {
        var at = new Date(lastSeen || "").getTime();
        if (!Number.isFinite(at)) return "";
        var age = Date.now() - at;
        if (age < 60000) return "Last active just now";
        if (age < 3600000) return "Last active " + Math.max(1, Math.round(age / 60000)) + " min ago";
        var now = new Date();
        var then = new Date(at);
        var time = ("0" + then.getHours()).slice(-2) + ":" + ("0" + then.getMinutes()).slice(-2);
        if (then.toDateString() === now.toDateString()) return "Last active today at " + time;
        if (then.toDateString() === new Date(now.getTime() - 86400000).toDateString()) {
            return "Last active yesterday at " + time;
        }
        var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return "Last active " + then.getDate() + " " + months[then.getMonth()] + " at " + time;
    }

    function render(presence) {
        if (!panel || !presence) return;
        var state = String(presence.state || "unknown");
        if (["online", "idle", "offline", "unknown"].indexOf(state) === -1) state = "unknown";

        var known = state !== "unknown";
        var hasAverage = presence.replyMinutes !== null && presence.replyMinutes !== undefined;

        // Nothing true to say yet: no table, no heartbeat and no answered
        // message. The clock underneath still gives the studio's time, and a
        // line of placeholder copy above it only made the column look broken.
        if (!known && !hasAverage) {
            panel.hidden = true;
            return;
        }

        if (dot) {
            dot.hidden = !known;
            dot.setAttribute("data-state", state);
        }
        if (label) {
            label.hidden = !known;
            if (known && label.textContent !== WORDS[state]) label.textContent = WORDS[state];
        }

        // The line the owner asked for: when he was last active. It is shown
        // when the dot is not green — beside "online" it would be a fact that
        // says nothing — and hidden when there is no moment to name.
        if (activity) {
            var words = known && state !== "online" ? formatLastActive(presence.lastSeen) : "";
            activity.hidden = !words;
            if (words && activity.textContent !== words) activity.textContent = words;
        }
        panel.hidden = false;

        if (!reply) return;
        if (!hasAverage) {
            // No answered message yet. Saying "average 0 min" would be a lie;
            // a stated ceiling is the honest placeholder until there is data.
            reply.textContent = "Usually replies within a day";
            reply.removeAttribute("title");
            reply.hidden = !known;
            return;
        }

        reply.textContent = "Average reply · " + formatMinutes(presence.replyMinutes);
        if (presence.answered) {
            reply.title = "Across " + presence.answered + " answered " +
                (presence.answered === 1 ? "message" : "messages");
        } else {
            reply.removeAttribute("title");
        }
        reply.hidden = false;
    }

    function readStatus() {
        if (document.hidden) return;
        fetch("/api/config", { cache: "no-store", credentials: "same-origin" })
            .then(function (response) { return response.ok ? response.json() : null; })
            .then(function (data) {
                if (data && data.presence) render(data.presence);
            })
            .catch(function () { /* the column simply stays as it was */ });
    }

    function start() {
        heartbeat();
        readStatus();
        if (beatTimer) window.clearInterval(beatTimer);
        if (statusTimer) window.clearInterval(statusTimer);
        beatTimer = window.setInterval(heartbeat, HEARTBEAT_MS);
        statusTimer = window.setInterval(readStatus, STATUS_MS);
    }

    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) {
            heartbeat();
            readStatus();
        }
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
