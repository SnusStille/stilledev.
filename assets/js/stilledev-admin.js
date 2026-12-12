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
    var state = { data: null, busy: false, filter: "" };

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

    /* ---------------------------------------------------------------- *
     * Telling the server which action this is
     * ---------------------------------------------------------------- *
     *
     * /api/auth/logout and /api/auth/preview are the same function as
     * /api/auth/session, reached through a rewrite. A rewrite is a reverse
     * proxy, so by the time the function runs the URL is the destination and
     * no longer says which of the three the browser asked for. The cookie is
     * how the client states it. See lib/endpoint.mjs for why that is a cookie
     * and not a header.
     *
     * Set immediately before the request, cleared immediately after: it must
     * never be present on a later call by accident.
     */
    var ACTION_COOKIE = "stilledev_auth_action";

    function withAction(name, run) {
        document.cookie = ACTION_COOKIE + "=" + encodeURIComponent(name) + "; Path=/; SameSite=Strict";
        var clear = function () {
            document.cookie = ACTION_COOKIE + "=; Path=/; Max-Age=0; SameSite=Strict";
        };
        var result;
        try {
            result = run();
        } catch (error) {
            clear();
            throw error;
        }
        return Promise.resolve(result).then(
            function (value) { clear(); return value; },
            function (error) { clear(); throw error; },
        );
    }

    function describeFailure(error) {
        if (error && error.notJson) {
            return "The API answered with a page instead of data — the deploy's routing is sending /api/* to the site. Deploy from main.";
        }
        if (error && error.status === 429) return "Too many attempts. Wait fifteen minutes.";
        if (error && error.status === 503) {
            if (error.message === "supabase_not_configured") {
                return "Supabase is not configured. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set on this environment, and the deploy must run after they are added.";
            }
            return "The server is missing something it needs. Check the environment variables.";
        }
        if (error && error.status === 500) return "The server is not configured. Check the environment variables.";
        if (error && error.status === 401) return "Wrong access key.";
        if (error && error.status === 403) return "That session is not allowed to do this.";
        if (error && error.status === 404) return "The API endpoint is not there. The deploy's routes are out of date.";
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
        withAction("logout", function () {
            return request("/api/auth/logout", { method: "POST" });
        })
            .then(function () {
                state.data = null;
                state.filter = "";
                if (els.signupSearch) els.signupSearch.value = "";
                if (els.health) els.health.hidden = true;
                showGate("Signed out.");
            })
            .catch(function (error) {
                // Saying "signed out" when the request failed is a lie that
                // leaves the owner signed in and believing otherwise.
                els.loginError.textContent = "Could not sign out: " + describeFailure(error);
            });
    }

    /* ---------------------------------------------------------------- *
     * Rendering
     * ---------------------------------------------------------------- */

    /* ---------------------------------------------------------------- *
     * What is wrong, if anything
     *
     * The panel can be open and useful with Supabase unset — sign-in works, the
     * release table works — but the two data tables cannot. Saying so in one
     * place, in words that name the variable and the fix, is the difference
     * between "it's broken" and a thing you can do something about.
     * ---------------------------------------------------------------- */

    function health(data) {
        if (!els.health) return;
        var notes = [];

        if (data && data.supabase === "missing") {
            notes.push(
                "Supabase is not configured, so the release list, Devmode grants and activity are unavailable. " +
                "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel for Production and Preview, then redeploy. " +
                "The key must be the Secret key, not the publishable one — a publishable key answers 401.",
            );
        } else if (data && data.supabase === "error") {
            notes.push(
                "Supabase answered with an error. The values are set but not usable: check the project URL, " +
                "that the key is the Secret key, and that supabase/schema.sql has been run.",
            );
        }

        if (data && data.release && data.release.mode === "locked") {
            notes.push("The site is held closed by hand: STILLEDEV_PRELAUNCH_MODE is \"locked\", so the release date is ignored.");
        }

        if (!notes.length) {
            els.health.hidden = true;
            els.health.innerHTML = "";
            return;
        }

        els.health.hidden = false;
        els.health.innerHTML = "";
        notes.forEach(function (text) {
            els.health.appendChild(el("p", { class: "admin-health-line", text: text }));
        });
    }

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

    function visibleSignups() {
        var rows = (state.data && state.data.signups) || [];
        var filter = state.filter.trim().toLowerCase();
        if (!filter) return rows;
        return rows.filter(function (row) {
            return String(row.email || "").toLowerCase().indexOf(filter) !== -1;
        });
    }

    function signups(rows) {
        var body = els.signups.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            var none = state.filter.trim()
                ? "Nothing matches " + state.filter.trim() + "."
                : "Nobody yet.";
            body.appendChild(el("tr", {}, [el("td", { colspan: "4", class: "admin-empty", text: none })]));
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
                health(data);
                cards(data.counts || {}, data.release);
                devs(data.devs || []);
                signups(visibleSignups());
                events(data.events || []);
                release(data.release);
                setStatus("owner");
                if (els.signupHint) {
                    var total = (data.signups || []).length;
                    var shown = visibleSignups().length;
                    els.signupHint.textContent = total && shown !== total
                        ? shown + " of " + total
                        : "";
                }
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
        if (els.devmodeHint) els.devmodeHint.textContent = "Opening…";
        withAction("preview", function () {
            return request("/api/auth/preview", {
                method: "POST",
                body: JSON.stringify({ preview: false }),
            });
        })
            .then(function () {
                if (els.devmodeHint) els.devmodeHint.textContent = "Devmode on. Opening the site.";
                toast("Devmode on");
                var opened = window.open("/", "_blank", "noopener");
                // A popup blocker is the common case for a click handler that
                // awaits first. Say so instead of silently doing nothing.
                if (!opened && els.devmodeHint) {
                    els.devmodeHint.textContent = "Devmode on. Your browser blocked the new tab — open the site from the header.";
                }
            })
            .catch(function (error) {
                if (els.devmodeHint) els.devmodeHint.textContent = "Failed: " + describeFailure(error);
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

    /* The two things an owner actually does with this table: read it, and get
       the addresses out of it. Copy-all exists because exporting a CSV to then
       open it to then copy a column is three steps for one. */
    function copyList() {
        var rows = visibleSignups();
        if (!rows.length) { toast("Nothing to copy"); return; }
        var text = rows.map(function (row) { return row.email; }).join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text)
                .then(function () { toast("Copied " + rows.length + " address" + (rows.length === 1 ? "" : "es")); })
                .catch(function () { toast("Could not copy"); });
            return;
        }
        // No clipboard API (an insecure origin, an old browser): show it instead
        // of pretending it worked.
        els.signupHint.textContent = text.slice(0, 120) + (text.length > 120 ? "…" : "");
        toast("Select and copy from the hint");
    }

    function filterSignups() {
        if (!state.data) return;
        signups(visibleSignups());
        var total = (state.data.signups || []).length;
        var shown = visibleSignups().length;
        if (els.signupHint) {
            els.signupHint.textContent = state.filter.trim()
                ? (total && shown !== total ? shown + " of " + total : "")
                : "";
        }
    }

    function markAll() {
        if (!state.data || !state.data.signups) return;
        var ids = state.data.signups.filter(function (row) { return !row.notified; }).map(function (row) { return row.id; });
        if (!ids.length) { toast("Nothing waiting"); return; }
        act("set-notified", { ids: ids }).then(function () {
            if (els.signupHint) els.signupHint.textContent = "Marked " + ids.length + ".";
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
        els.health = $("[data-health]");
        els.signupSearch = $("[data-signup-search]");

        if (!els.gate || !els.panel) return;

        els.loginForm.addEventListener("submit", login);
        els.signout.addEventListener("click", signout);
        $("[data-devmode]").addEventListener("click", devmode);
        els.grantForm.addEventListener("submit", grant);
        $("[data-copy]").addEventListener("click", copyLink);
        $("[data-export]").addEventListener("click", exportCsv);
        $("[data-mark-all]").addEventListener("click", markAll);
        $("[data-copy-list]").addEventListener("click", copyList);
        if (els.signupSearch) {
            els.signupSearch.addEventListener("input", function () {
                state.filter = els.signupSearch.value || "";
                filterSignups();
            });
        }
        if (els.reveal) els.reveal.addEventListener("click", toggleReveal);

        check();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
        boot();
    }
})();
