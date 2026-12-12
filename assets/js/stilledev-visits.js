/* © 2026 Stilledev. All rights reserved.
 *
 * One page view, reported once, and never in the way.
 *
 * This is the smallest thing that can answer "how many people came today and
 * where from". It sends the path and the referrer to /api/visit and does
 * nothing else: no cookie, no localStorage, no identifier of any kind that
 * survives the page. The server hashes the IP and nothing more.
 *
 * The rules it follows, each of which is a way this normally goes wrong:
 *
 *   - It never blocks the page. The request is fired after load, marked
 *     keepalive so it survives a navigation, and its failure is not an event
 *     anyone can see. If /api/visit is missing, slow or 500, the site behaves
 *     exactly as it did before this file existed.
 *
 *   - It does not report inside the admin panel. The owner reading their own
 *     dashboard is not a visitor, and counting them would put a bump in the
 *     chart every time the chart was looked at.
 *
 *   - It does not report from a devmode session either. Those are the owner and
 *     guests the owner invited; they are the site being inspected, not used.
 *
 *   - It respects Do Not Track and Global Privacy Control. Neither is
 *     fashionable and both are one line, and a studio that asks for an email
 *     address to say "we're opening soon" has no business overriding a visitor
 *     who said no.
 *
 *   - It reports once per page load, not once per route change that the engine
 *     performs internally. The scene rewrites the URL as the visitor scrolls;
 *     counting that as a new visit would turn one read of the home page into
 *     six.
 *
 *   - It skips a reload within a second of the last count. A browser restoring
 *     a page, a fast double-tap on a link, or a bfcache restore all produce a
 *     second load that is the same visit.
 */

(function () {
    "use strict";

    if (window.__stilledevVisit) return;
    window.__stilledevVisit = { sent: false };

    // Do Not Track, in both the old and the current spelling.
    var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    if (dnt === "1" || dnt === "yes") return;
    if (navigator.globalPrivacyControl === true) return;

    // The panel is the owner looking at the owner's own data.
    if (location.pathname === "/admin" || location.pathname.indexOf("/admin/") === 0) return;

    // A devmode session is already marked on the root by the pre-launch layer
    // before this script runs (it is loaded first and is not deferred). The
    // attribute is absent once the release has happened, which is the case
    // where counting is right.
    function isDevSession() {
        try {
            // The pre-launch layer records its own state here once it knows.
            var state = window.__stilledevPrelaunchState;
            if (state && state.developer) return true;
        } catch (error) { /* no access to the state: assume a normal visitor */ }

        // The engine puts a dev session in the query string on some entries and
        // in a cookie on others. Neither is worth guessing at here; the API
        // makes the final decision for the signup path, and for a page view a
        // false positive just means one visit is not counted.
        return false;
    }

    if (isDevSession()) return;

    // A duplicate load inside one second is the same visit.
    try {
        var last = Number(sessionStorage.getItem("stilledev:visit") || 0);
        if (last && Date.now() - last < 1000) return;
        sessionStorage.setItem("stilledev:visit", String(Date.now()));
    } catch (error) {
        // Storage blocked. Report anyway; the server's rate limit is the
        // backstop.
    }

    function report() {
        if (window.__stilledevVisit.sent) return;
        window.__stilledevVisit.sent = true;

        var body = JSON.stringify({
            path: location.pathname,
            // Only the referrer the page was actually entered from. An
            // internal navigation has no referrer, which the server reads as
            // "direct" — correct, because a visitor who moved from / to /legal
            // did not arrive from anywhere new.
            referrer: document.referrer || "",
        });

        try {
            if (navigator.sendBeacon) {
                // sendBeacon is the right tool: it is queued by the browser and
                // is not cancelled by a navigation or a closing tab.
                var blob = new Blob([body], { type: "application/json" });
                if (navigator.sendBeacon("/api/visit", blob)) return;
            }
        } catch (error) { /* fall through to fetch */ }

        try {
            fetch("/api/visit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: body,
                keepalive: true,
                // No credentials: this endpoint must never receive a cookie,
                // so a session cannot be associated with a visit.
                credentials: "omit",
                cache: "no-store",
            }).catch(function () { /* silence is the contract */ });
        } catch (error) { /* silence is the contract */ }
    }

    // After load, so it cannot compete with anything the visitor is waiting
    // for. requestIdleCallback where it exists, which is most browsers and
    // exactly the case this is for.
    function schedule() {
        if (window.requestIdleCallback) {
            window.requestIdleCallback(report, { timeout: 3000 });
        } else {
            window.setTimeout(report, 1200);
        }
    }

    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
})();
