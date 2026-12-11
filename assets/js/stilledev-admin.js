/* © 2026 Stilledev. All rights reserved.
 *
 * The admin panel.
 *
 * Everything here is a thin front over /api/admin/*, which is where the real
 * checking happens: the panel never holds the Supabase key, never talks to the
 * database directly, and shows nothing until the server has confirmed a signed
 * owner session. Hiding the panel in the browser is a courtesy; it is not the
 * security boundary.
 */

(function () {
    "use strict";

    if (window.__stilledevAdmin) return;
    window.__stilledevAdmin = { loaded: true };

    var els = {};
    var state = { data: null, busy: false };

    function $(selector, root) {
        return (root || document).querySelector(selector);
    }

    function el(tag, attrs, children) {
        var node = document.createElement(tag);
        if (attrs) {
            Object.keys(attrs).forEach(function (key) {
                if (key === "text") node.textContent = attrs[key];
                else if (key === "class") node.className = attrs[key];
                else node.setAttribute(key, attrs[key]);
            });
        }
        (children || []).forEach(function (child) {
            node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
        });
        return node;
    }

    function toast(message) {
        var node = document.querySelector(".admin-toast");
        if (!node) {
            node = el("div", { class: "admin-toast" });
            document.body.appendChild(node);
        }
        node.textContent = message;
        node.setAttribute("data-shown", "true");
        window.clearTimeout(toast._timer);
        toast._timer = window.setTimeout(function () {
            node.setAttribute("data-shown", "false");
        }, 2400);
    }

    function fmtDate(value) {
        if (!value) return "—";
        var d = new Date(value);
        if (isNaN(d.getTime())) return "—";
        return d.toLocaleString("sv-SE", {
            year: "numeric", month: "short", day: "numeric",
            hour: "2-digit", minute: "2-digit",
        });
    }

    function when(value) {
        if (!value) return "—";
        var ms = Date.now() - new Date(value).getTime();
        if (!isFinite(ms) || ms < 0) return fmtDate(value);
        var mins = Math.round(ms / 60000);
        if (mins < 1) return "just now";
        if (mins < 60) return mins + " min ago";
        var hours = Math.round(mins / 60);
        if (hours < 24) return hours + " h ago";
        var days = Math.round(hours / 24);
        if (days < 30) return days + " d ago";
        return fmtDate(value);
    }

    function request(url, options) {
        return fetch(url, Object.assign({
            credentials: "same-origin",
            cache: "no-store",
            headers: { "Content-Type": "application/json" },
        }, options || {})).then(function (response) {
            // A response that is not JSON is not an answer from this API. The
            // most likely cause is a rewrite: the deploy once sent every
            // /api/* request to index.html, so the panel received a full HTML
            // page, failed to parse it, and reported "Could not reach the
            // server" — which was true but told nobody anything. Naming the
            // shape is what makes that failure diagnosable from the page.
            var type = response.headers.get("content-type") || "";
            return response.text().then(function (raw) {
                var body = {};
                if (type.indexOf("json") !== -1) {
                    try { body = JSON.parse(raw) || {}; } catch (error) { body = {}; }
                } else if (raw) {
                    var error = new Error("not-json");
                    error.status = response.status;
                    error.notJson = true;
                    throw error;
                }
                if (!response.ok) {
                    var failed = new Error(body.error || ("HTTP " + response.status));
                    failed.status = response.status;
                    throw failed;
                }
                return body;
            });
        });
    }

    function describeFailure(error) {
        if (error && error.notJson) {
            return "The API answered with a page instead of data — the deploy's routing is sending /api/* to the site. Deploy from main.";
        }
        if (error && error.status === 429) return "Too many attempts. Wait fifteen minutes.";
        if (error && error.status === 500) return "The server is not configured. Check the environment variables.";
        if (error && error.status === 401) return "Wrong access key.";
        if (error && error.status) return "The server answered " + error.status + ".";
        return "Could not reach the server.";
    }

    /* ---------------------------------------------------------------- *
     * Session
     * ---------------------------------------------------------------- */

    function showGate(message) {
        els.gate.hidden = false;
        els.panel.hidden = true;
        els.signout.hidden = true;
        setStatus("locked");
        if (message) els.loginError.textContent = message;
    }

    function showPanel() {
        els.gate.hidden = true;
        els.panel.hidden = false;
        els.signout.hidden = false;
        setStatus("owner");
        els.loginError.textContent = "";
    }

    function setStatus(word) {
        if (els.statusText) els.statusText.textContent = word;
        else if (els.status) els.status.textContent = word;
        if (els.status) els.status.setAttribute("data-state", word === "owner" ? "open" : "closed");
    }

    // The key is a secret the owner typed and is likely to mistype. Letting them
    // read it back is a courtesy, not a weakening: the field still submits the
    // same bytes, and nothing is stored.
    function toggleReveal() {
        var input = $("#admin-pw");
        if (!input || !els.reveal) return;
        var showing = input.getAttribute("type") === "text";
        input.setAttribute("type", showing ? "password" : "text");
        els.reveal.textContent = showing ? "Show" : "Hide";
        els.reveal.setAttribute("aria-pressed", showing ? "false" : "true");
        els.reveal.setAttribute("aria-label", showing ? "Show the key" : "Hide the key");
        input.focus();
    }

    function check() {
        return request("/api/auth/session")
            .then(function (data) {
                if (data && data.authenticated && data.role === "owner") {
                    showPanel();
                    return load();
                }
                showGate("");
                return null;
            })
            .catch(function (error) {
                // If the session endpoint cannot be reached there is nothing to
                // show, and guessing would be worse than saying so — so the
                // failure says what it saw rather than that it saw nothing.
                showGate(describeFailure(error));
            });
    }

    function login(event) {
        event.preventDefault();
        var input = $("#admin-pw");
        var value = input.value;
        if (!value) return;

        els.loginError.textContent = "";
        var button = els.loginForm.querySelector("button");
        button.disabled = true;
        if (els.loginLabel) els.loginLabel.textContent = "Checking";

        request("/api/admin/login", {
            method: "POST",
            body: JSON.stringify({ password: value }),
        })
            .then(function () {
                input.value = "";
                showPanel();
                return load();
            })
            .catch(function (error) {
                els.loginError.textContent = describeFailure(error);
            })
            .then(function () {
                button.disabled = false;
                if (els.loginLabel) els.loginLabel.textContent = "Authenticate";
            });
    }

    function signout() {
        request("/api/auth/logout", { method: "POST" })
            .catch(function () { /* the cookie is cleared server-side either way */ })
            .then(function () { showGate("Signed out."); });
    }

    /* ---------------------------------------------------------------- *
     * Rendering
     * ---------------------------------------------------------------- */

    function cards(counts, release) {
        els.cards.innerHTML = "";
        var items = [
            ["On the list", counts.signups],
            ["Not yet told", counts.pending],
            ["Devmode granted", counts.activeDevs],
            ["Days to release", release ? Math.max(0, Math.ceil((release.releaseAtMs - Date.now()) / 86400000)) : "—"],
        ];
        items.forEach(function (item) {
            els.cards.appendChild(
                el("div", { class: "admin-card" }, [
                    el("span", { class: "admin-card-value", text: String(item[1]) }),
                    el("span", { class: "admin-card-label", text: item[0] }),
                ]),
            );
        });
    }

    function devs(rows) {
        var body = els.devs.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            body.appendChild(el("tr", {}, [el("td", { colspan: "5", class: "admin-empty", text: "Nobody yet." })]));
            return;
        }
        rows.forEach(function (row) {
            var tag = el("span", {
                class: "admin-tag " + (row.active ? "admin-tag--on" : "admin-tag--off"),
                text: row.active ? "active" : "revoked",
            });
            var actions = el("td");
            if (row.active) {
                var revoke = el("button", { class: "admin-link", type: "button", text: "Revoke" });
                revoke.addEventListener("click", function () { act("revoke-dev", { id: row.id }); });
                actions.appendChild(revoke);
            } else {
                var remove = el("button", { class: "admin-link", type: "button", text: "Delete" });
                remove.addEventListener("click", function () { act("delete-dev", { id: row.id }); });
                actions.appendChild(remove);
            }

            body.appendChild(el("tr", {}, [
                el("td", { text: row.email }),
                el("td", { text: row.expires_at ? fmtDate(row.expires_at) : "never" }),
                el("td", { text: row.last_used_at ? when(row.last_used_at) : "never" }),
                el("td", {}, [tag]),
                actions,
            ]));
        });
    }

    function signups(rows) {
        var body = els.signups.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            body.appendChild(el("tr", {}, [el("td", { colspan: "4", class: "admin-empty", text: "Nobody yet." })]));
            return;
        }
        rows.forEach(function (row) {
            var tag = el("span", {
                class: "admin-tag " + (row.notified ? "admin-tag--on" : ""),
                text: row.notified ? "told" : "waiting",
            });
            var actions = el("td");
            var remove = el("button", { class: "admin-link", type: "button", text: "Delete" });
            remove.addEventListener("click", function () { act("delete-signup", { id: row.id }); });
            actions.appendChild(remove);

            body.appendChild(el("tr", {}, [
                el("td", { text: row.email }),
                el("td", { text: when(row.created_at) }),
                el("td", {}, [tag]),
                actions,
            ]));
        });
    }

    function events(rows) {
        var body = els.events.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            body.appendChild(el("tr", {}, [el("td", { colspan: "2", class: "admin-empty", text: "Nothing yet." })]));
            return;
        }
        rows.forEach(function (row) {
            body.appendChild(el("tr", {}, [
                el("td", { text: when(row.created_at) }),
                el("td", { text: row.action || "—" }),
            ]));
        });
    }

    function release(release) {
        var body = els.release.querySelector("tbody");
        body.innerHTML = "";
        if (!release) {
            body.appendChild(el("tr", {}, [el("td", { class: "admin-empty", text: "Release endpoint unavailable." })]));
            return;
        }
        var rows = [
            ["Release instant", fmtDate(release.releaseAt)],
            ["Mode", release.mode || "—"],
            ["Pre-launch", release.preLaunch ? "yes" : "no"],
            ["Configured by", "STILLEDEV_RELEASE_AT / STILLEDEV_PRELAUNCH_MODE"],
        ];
        rows.forEach(function (pair) {
            body.appendChild(el("tr", {}, [
                el("td", { class: "admin-label", text: pair[0] }),
                el("td", { text: String(pair[1]) }),
            ]));
        });
    }

    function load() {
        setStatus("loading");
        return request("/api/admin/data")
            .then(function (data) {
                if (!data || !data.ok) throw Object.assign(new Error("failed"), { status: 401 });
                state.data = data;
                cards(data.counts, data.release);
                devs(data.devs);
                signups(data.signups);
                events(data.events);
                release(data.release);
                setStatus("owner");
                renderReleaseBanner(data.release);
                return request("/api/release").catch(function () { return null; });
            })
            .catch(function (error) {
                if (error.status === 401) {
                    showGate("Your session has expired. Sign in again.");
                    return;
                }
                setStatus("error");
                toast("Could not load: " + error.message);
            });
    }

    function act(action, payload) {
        if (state.busy) return;
        state.busy = true;
        return request("/api/admin/data", {
            method: "POST",
            body: JSON.stringify(Object.assign({ action: action }, payload || {})),
        })
            .then(function () {
                toast(action.replace(/-/g, " "));
                return load();
            })
            .catch(function (error) {
                toast("Failed: " + error.message);
            })
            .then(function () {
                state.busy = false;
            });
    }

    /* ---------------------------------------------------------------- *
     * Actions
     * ---------------------------------------------------------------- */

    function devmode() {
        // Public preview is the state where the owner sees exactly what a
        // visitor sees, which is not what this button is for. Clearing it is
        // what unlocks the real site.
        request("/api/auth/preview", {
            method: "POST",
            body: JSON.stringify({ preview: false }),
        })
            .then(function () {
                toast("Devmode on");
                setTimeout(function () { window.open("/", "_blank", "noopener"); }, 240);
            })
            .catch(function (error) {
                els.devmodeHint.textContent = "Failed: " + error.message;
            });
    }

    function grant(event) {
        event.preventDefault();
        els.grantError.textContent = "";
        var email = $("#grant-email").value.trim();
        var days = Number($("input[name=days]").value) || 30;
        if (!email) return;

        var button = els.grantForm.querySelector("button[type=submit]");
        button.disabled = true;

        request("/api/admin/grant-dev", {
            method: "POST",
            body: JSON.stringify({ email: email, days: days }),
        })
            .then(function (data) {
                els.grantResult.hidden = false;
                els.grantLink.textContent = data.link;
                els.grantLink.setAttribute("data-link", data.link);
                els.grantError.textContent = "";
                $("#grant-email").value = "";
                toast("Granted to " + data.email);
                return load();
            })
            .catch(function (error) {
                els.grantError.textContent = error.message === "invalid_email"
                    ? "That is not an email address."
                    : "Failed: " + error.message;
            })
            .then(function () {
                button.disabled = false;
                if (els.loginLabel) els.loginLabel.textContent = "Authenticate";
            });
    }

    function copyLink() {
        var link = els.grantLink.getAttribute("data-link") || els.grantLink.textContent;
        if (!link) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).then(function () { toast("Copied"); });
        } else {
            var range = document.createRange();
            range.selectNodeContents(els.grantLink);
            var selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            toast("Selected — copy it");
        }
    }

    function exportCsv() {
        request("/api/admin/data", {
            method: "POST",
            body: JSON.stringify({ action: "export" }),
        })
            .then(function (data) {
                if (!data.csv) throw new Error("empty");
                var blob = new Blob([data.csv], { type: "text/csv;charset=utf-8" });
                var url = URL.createObjectURL(blob);
                var a = document.createElement("a");
                a.href = url;
                a.download = "stilledev-release-list-" + new Date().toISOString().slice(0, 10) + ".csv";
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
                els.signupHint.textContent = "Exported.";
            })
            .catch(function (error) { toast("Export failed: " + error.message); });
    }

    function markAll() {
        if (!state.data || !state.data.signups) return;
        var ids = state.data.signups.filter(function (row) { return !row.notified; }).map(function (row) { return row.id; });
        if (!ids.length) { toast("Nothing waiting"); return; }
        act("set-notified", { ids: ids }).then(function () {
            els.signupHint.textContent = "Marked " + ids.length + ".";
        });
    }

    /* ---------------------------------------------------------------- *
     * Boot
     * ---------------------------------------------------------------- */

    // The one number an owner wants at a glance: how long until the site opens
    // itself. Written from the same timestamp the gate reads, so it cannot drift.
    function renderReleaseBanner(release) {
        if (!els.releaseValue) return;
        if (!release || !release.releaseAt) {
            els.releaseValue.textContent = "—";
            if (els.releaseNote) els.releaseNote.textContent = "";
            return;
        }
        var at = new Date(release.releaseAt);
        els.releaseValue.textContent = at.toLocaleString("en-GB", {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm",
        }) + " · Europe/Stockholm";

        var note = "";
        if (release.preLaunch === false) {
            note = "The site is open. The gate is over and the countdown is gone.";
        } else if (release.mode === "locked") {
            note = "Held closed by hand: STILLEDEV_PRELAUNCH_MODE is \"locked\", so the date below is ignored.";
        } else {
            var left = new Date(release.releaseAt).getTime() - Date.now();
            if (left > 0) {
                var days = Math.floor(left / 86400000);
                var hours = Math.floor((left % 86400000) / 3600000);
                note = "Opens by itself in " + days + " d " + hours + " h. Nothing has to be done.";
            }
        }
        if (els.releaseNote) els.releaseNote.textContent = note;
    }

    function boot() {
        els.gate = $("[data-gate]");
        els.panel = $("[data-panel]");
        els.signout = $("[data-signout]");
        els.status = $("[data-status]");
        els.statusText = $("[data-status-text]");
        els.reveal = $("[data-reveal]");
        els.loginLabel = $("[data-login-label]");
        els.releaseValue = $("[data-release-value]");
        els.releaseNote = $("[data-release-note]");
        els.loginForm = $("[data-login]");
        els.loginError = $("[data-login-error]");
        els.cards = $("[data-cards]");
        els.devs = $("[data-devs]");
        els.signups = $("[data-signups]");
        els.events = $("[data-events]");
        els.release = $("[data-release]");
        els.grantForm = $("[data-grant]");
        els.grantError = $("[data-grant-error]");
        els.grantResult = $("[data-grant-result]");
        els.grantLink = $("[data-grant-link]");
        els.devmodeHint = $("[data-devmode-hint]");
        els.signupHint = $("[data-signup-hint]");

        if (!els.gate || !els.panel) return;

        els.loginForm.addEventListener("submit", login);
        els.signout.addEventListener("click", signout);
        $("[data-devmode]").addEventListener("click", devmode);
        els.grantForm.addEventListener("submit", grant);
        $("[data-copy]").addEventListener("click", copyLink);
        $("[data-export]").addEventListener("click", exportCsv);
        $("[data-mark-all]").addEventListener("click", markAll);
        if (els.reveal) els.reveal.addEventListener("click", toggleReveal);

        check();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
        boot();
    }
})();
