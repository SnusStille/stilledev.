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
        // The word is not the state's name. "owner" is what the panel calls a
        // live session, but a lamp labelled "owner" reads as a person; "signed
        // in" is what it means. Keeping the two apart means the status line can
        // change its wording without the stylesheet and the state machine
        // having to agree on the same vocabulary.
        var words = { owner: "signed in", loading: "checking", error: "offline", locked: "locked" };
        if (els.statusText) els.statusText.textContent = words[word] || word;
        else if (els.status) els.status.textContent = words[word] || word;
        if (!els.status) return;
        var state = word === "owner" ? "open" : word === "loading" ? "loading" : word === "error" ? "error" : "closed";
        els.status.setAttribute("data-state", state);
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

    /* Is this grant still worth counting on?
     *
     * The server marks a row inactive when the owner revokes it, and sends
     * `active: false` for that. But a grant with an expiry date in the past is
     * also finished, and until now the table called it "active" because the
     * database still said so — a lamp that says a person has access when the
     * clock has already taken it away. Three states, not two. */
    function devState(row) {
        if (!row.active) return "revoked";
        if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return "expired";
        return "active";
    }

    function devs(rows) {
        var body = els.devs.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            body.appendChild(el("tr", {}, [el("td", { colspan: "5", class: "admin-empty", text: "Nobody yet. Grant Devmode above and the link appears here." })]));
            return;
        }

        // Live grants first, then expired, then revoked; newest inside each
        // group. The table is a worklist, and the rows that still matter
        // belong at the top of it.
        var rank = { active: 0, expired: 1, revoked: 2 };
        rows = rows.slice().sort(function (a, b) {
            var byState = rank[devState(a)] - rank[devState(b)];
            if (byState !== 0) return byState;
            return new Date(b.created_at || 0) - new Date(a.created_at || 0);
        });

        rows.forEach(function (row) {
            var state = devState(row);
            var tag = el("span", {
                class: "admin-tag " + (state === "active" ? "admin-tag--on" : "admin-tag--off"),
                text: state,
            });
            var actions = el("td");
            if (state === "active") {
                // Re-issue first: a grant that is working is far more often
                // "send the link again" than "take it away", and the
                // destructive action should not be the one nearest the thumb.
                var again = el("button", { class: "admin-link", type: "button", text: "Send link" });
                again.addEventListener("click", function () { reissue(row, again); });
                actions.appendChild(again);
                actions.appendChild(document.createTextNode(" "));

                var revoke = el("button", { class: "admin-link", type: "button", text: "Revoke" });
                revoke.addEventListener("click", function () { act("revoke-dev", { id: row.id }, revoke); });
                actions.appendChild(revoke);
            } else {
                var remove = el("button", { class: "admin-link admin-link--danger", type: "button", text: "Delete" });
                remove.addEventListener("click", function () {
                    var tr = remove.closest("tr");
                    confirmDelete(tr, "Delete this grant", function () {
                        act("delete-dev", { id: row.id }, remove);
                    });
                });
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
            var remove = el("button", { class: "admin-link admin-link--danger", type: "button", text: "Delete" });
            remove.addEventListener("click", function () {
                var tr = remove.closest("tr");
                confirmDelete(tr, "Remove this address", function () {
                    act("delete-signup", { id: row.id }, remove);
                });
            });
            actions.appendChild(remove);

            body.appendChild(el("tr", {}, [
                el("td", { text: row.email }),
                el("td", { text: when(row.created_at) }),
                el("td", {}, [tag]),
                actions,
            ]));
        });
    }

    /* The log used to print the raw action name and nothing else: "set-notified",
       "revoke-dev", "export". Those are the API's words, not an owner's, and the
       detail column was empty even though every entry carries a jsonb payload
       that says what happened — how many addresses, which grant, which export.
       A log you have to decode in your head is a log you stop reading. */
    var ACTION_WORDS = {
        "revoke-dev": ["Revoked a grant", "off"],
        "delete-dev": ["Deleted a grant", "off"],
        "delete-signup": ["Removed an address", "off"],
        "set-notified": ["Marked addresses as told", "on"],
        "export": ["Exported the list", ""],
        "grant": ["Granted Devmode", "on"],
        "login": ["Signed in", ""],
        "signout": ["Signed out", ""],
    };

    function describeEvent(row) {
        var known = ACTION_WORDS[row.action];
        var label = known ? known[0] : (row.action || "—");
        var detail = row.detail || {};
        var bits = [];
        if (typeof detail.count === "number") bits.push(detail.count + (detail.count === 1 ? " item" : " items"));
        if (typeof detail.email === "string") bits.push(detail.email);
        if (typeof detail.days === "number") bits.push(detail.days + " days");
        return { label: label, tone: known ? known[1] : "", detail: bits.join(" · ") };
    }

    function events(rows) {
        var body = els.events.querySelector("tbody");
        body.innerHTML = "";
        if (!rows.length) {
            body.appendChild(el("tr", {}, [el("td", { colspan: "3", class: "admin-empty", text: "Nothing yet. Every change made here is written down." })]));
            return;
        }
        rows.forEach(function (row) {
            var described = describeEvent(row);
            var what = el("td");
            if (described.tone) {
                what.appendChild(el("span", { class: "admin-tag admin-tag--" + described.tone, text: described.label }));
            } else {
                what.appendChild(document.createTextNode(described.label));
            }
            body.appendChild(el("tr", {}, [
                el("td", { class: "admin-dim", text: when(row.created_at) }),
                what,
                el("td", { class: "admin-dim", text: described.detail }),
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

    /* ------------------------------------------------------------------ *
     * Visitors
     * ------------------------------------------------------------------ *
     *
     * Four numbers, two lists and a table. The shape is the API's — this draws
     * what lib/visits.mjs computed rather than recomputing it, so the panel and
     * the endpoint cannot disagree about how many people came.
     *
     * Three states, and they are genuinely three:
     *
     *   null           there is no visits table yet. Say so, and name the file
     *                  that creates it. An empty chart here would be a lie:
     *                  nobody has visited and nobody can be counted look
     *                  identical on a screen and mean opposite things.
     *   zero rows      the table exists and is empty. The site has had no
     *                  visitors since this was deployed, which for a pre-launch
     *                  site is normal and worth saying plainly.
     *   rows           draw it.
     */

    function visits(data) {
        var report = data && data.visits;
        var empty = els.visitEmpty;
        var grid = els.visitGrid;
        var paths = els.visitPathsWrap;

        function showEmpty(text, sql) {
            if (empty) empty.hidden = false;
            if (els.visitEmptyText) els.visitEmptyText.textContent = text;
            if (els.visitSql) els.visitSql.hidden = !sql;
            if (grid) grid.hidden = true;
            if (paths) paths.hidden = true;
            ["today", "month", "avg", "unique"].forEach(function (key) {
                if (els["visit" + key.charAt(0).toUpperCase() + key.slice(1)]) {
                    els["visit" + key.charAt(0).toUpperCase() + key.slice(1)].textContent = "—";
                }
            });
        }

        if (!report) {
            showEmpty(
                "No table to read yet. Run supabase/visits.sql in Supabase once and this fills itself.",
                true,
            );
            return;
        }

        var totals = report.totals || {};
        var days = report.days || [];

        if (els.visitToday) els.visitToday.textContent = String(days[0] && days[0].day === utcToday() ? days[0].views : 0);
        if (els.visitMonth) els.visitMonth.textContent = String(totals.views || 0);
        if (els.visitAvg) els.visitAvg.textContent = String(totals.perDay || 0);
        if (els.visitUnique) {
            els.visitUnique.textContent = String(
                days[0] && days[0].day === utcToday() ? days[0].visitors : 0,
            );
        }

        if (!totals.views) {
            showEmpty(
                "The table is there and nothing has been counted yet. This is what a pre-launch site looks like before anyone has found it.",
                false,
            );
            return;
        }

        if (empty) empty.hidden = true;
        if (grid) grid.hidden = false;
        if (paths) paths.hidden = false;

        // Channels. A bar per row, scaled to the largest, because the question
        // is "which one matters" and not "what fraction of 100 is this".
        if (els.visitSources) {
            els.visitSources.innerHTML = "";
            var top = Math.max.apply(null, report.sources.map(function (row) { return row.views; }).concat([1]));
            report.sources.forEach(function (row) {
                els.visitSources.appendChild(el("li", { class: "admin-source" }, [
                    el("span", { class: "admin-source-name", text: sourceName(row.source) }),
                    el("span", { class: "admin-source-bar", "aria-hidden": "true" }, [
                        el("span", { style: "width:" + Math.round((row.views / top) * 100) + "%" }),
                    ]),
                    el("span", { class: "admin-source-count", text: String(row.views) }),
                    el("span", { class: "admin-source-share admin-dim", text: row.share + "%" }),
                ]));
            });
        }

        // Days, newest first, as text. Not a sparkline: thirty labelled rows
        // survive printing, selecting and a screen reader, and they show a zero
        // day as a zero instead of as nothing.
        if (els.visitDays) {
            els.visitDays.innerHTML = "";
            var peak = Math.max.apply(null, report.days.map(function (row) { return row.views; }).concat([1]));
            report.days.slice(0, 14).forEach(function (row) {
                els.visitDays.appendChild(el("li", { class: "admin-day" }, [
                    el("span", { class: "admin-day-date admin-dim", text: shortDate(row.day) }),
                    el("span", { class: "admin-day-bar", "aria-hidden": "true" }, [
                        el("span", {
                            style: "width:" + Math.max(2, Math.round((row.views / peak) * 100)) + "%",
                        }),
                    ]),
                    el("span", { class: "admin-day-count", text: String(row.views) }),
                    el("span", {
                        class: "admin-day-unique admin-dim",
                        text: row.visitors + (row.visitors === 1 ? " person" : " people"),
                    }),
                ]));
            });
        }

        if (els.visitPaths) {
            var body = els.visitPaths.querySelector("tbody");
            body.innerHTML = "";
            (report.paths || []).forEach(function (row) {
                body.appendChild(el("tr", {}, [
                    el("td", { text: row.path }),
                    el("td", { class: "admin-dim", text: String(row.views) }),
                ]));
            });
        }
    }

    /* ------------------------------------------------------------------ *
     * Seeing the site the way everybody else sees it
     * ------------------------------------------------------------------ *
     *
     * The problem this solves: the owner is always in devmode, because the
     * owner is always signed in, and the pre-launch layer stands down for a
     * developer. So the one thing the panel could never do was answer "what
     * does a visitor actually see" — the question it exists to help with.
     * Checking meant a second browser or a private window, and remembering to
     * go back.
     *
     * /api/auth/preview already existed and always did: it sets a cookie that
     * makes a signed-in developer read as a visitor, without destroying the
     * session. Nothing was using it. This is the switch.
     *
     * It is a cookie, not a mode in this page, so it survives navigation and
     * applies to every tab. The button that turns it off is on the same line
     * and appears only when it is on.
     */

    function setPreview(enabled) {
        return request("/api/auth/preview", {
            method: "POST",
            body: JSON.stringify({ preview: enabled }),
        })
            .then(function () {
                state.preview = enabled;
                renderViewAs(enabled);
                toast(enabled ? "You are now seeing the visitor’s site" : "Full access restored");
                return request("/api/auth/session").catch(function () { return null; });
            })
            .catch(function (error) {
                toast("Could not switch: " + describeFailure(error));
            });
    }

    function renderViewAs(preview) {
        if (!els.viewAsLine) return;
        if (preview) {
            els.viewAsLine.textContent =
                "You are reading as a visitor. The gate is on for this browser, exactly as it is for everybody else.";
            els.viewAsLine.setAttribute("data-active", "true");
        } else {
            els.viewAsLine.textContent =
                "Reading this panel as the owner. Everything is unlocked, which is why the site you see is not the site a visitor sees.";
            els.viewAsLine.removeAttribute("data-active");
        }
        if (els.viewAsOff) els.viewAsOff.hidden = !preview;
        if (els.viewAsLink) els.viewAsLink.hidden = preview;
    }

    /** The channel names are the API's; these are how they read. */
    function sourceName(source) {
        var names = {
            direct: "Typed or bookmarked",
            internal: "From this site",
            other: "Somewhere else",
            x: "X",
            tiktok: "TikTok",
            bluesky: "Bluesky",
            linkedin: "LinkedIn",
            instagram: "Instagram",
            google: "Google",
            bing: "Bing",
            duckduckgo: "DuckDuckGo",
            facebook: "Facebook",
            github: "GitHub",
            youtube: "YouTube",
            dribbble: "Dribbble",
            behance: "Behance",
            notion: "Notion",
        };
        return names[source] || source;
    }

    function utcToday() {
        return new Date().toISOString().slice(0, 10);
    }

    function shortDate(day) {
        var parts = String(day).split("-");
        if (parts.length !== 3) return String(day);
        return parts[2] + "/" + parts[1];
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
                visits(data);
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
                return request("/api/release")
                    .then(function (release) {
                        // Whether this browser is currently reading as a
                        // visitor is the session's answer, not this page's.
                        return request("/api/auth/session")
                            .then(function (session) {
                                renderViewAs(Boolean(session && session.preview));
                            })
                            .catch(function () { renderViewAs(false); })
                            .then(function () { return release; });
                    })
                    .catch(function () { return null; });
            })
            .catch(function (error) {
                if (error.status === 401) {
                    showGate("Your session has expired. Sign in again.");
                    return;
                }
                setStatus("error");

                // A failed refresh must not erase a panel that is already
                // showing something. Leaving the last good data on screen and
                // saying that it is old is more useful than four tables of
                // "Loading…" — and the owner can still read the addresses they
                // came for. Only the first load has nothing to keep.
                var stale = Boolean(state.data);
                health(state.data || {});
                if (stale && els.health) {
                    els.health.hidden = false;
                    els.health.insertBefore(
                        el("p", {
                            class: "admin-health-line",
                            text: "Could not refresh. What is shown was read before this failure and may be out of date. " + describeFailure(error),
                        }),
                        els.health.firstChild,
                    );
                }
                toast(stale ? "Showing the last data — refresh failed" : "Could not load: " + describeFailure(error));
            });
    }

    /* Doing something, and saying what happened.
     *
     * Two things were wrong here. The confirmation was the action's own name
     * with the hyphens taken out — "revoke dev", "set notified" — which is the
     * API's vocabulary read back at the person who just pressed the button.
     * And a failure said `error.message`, which for a network error is
     * "Failed to fetch" and for a 500 is "failed": words that tell nobody
     * anything they can act on.
     *
     * The button also goes quiet for the duration now. A request that takes
     * two seconds and gives no sign of life is how a second click gets made,
     * and a second click on "revoke" is a second request. */
    var ACT_WORDS = {
        "revoke-dev": "Access revoked",
        "delete-dev": "Grant deleted",
        "delete-signup": "Address removed",
        "set-notified": "Marked as told",
    };

    function act(action, payload, button) {
        if (state.busy) return Promise.resolve();
        state.busy = true;
        if (button) {
            button.disabled = true;
            button.setAttribute("data-busy", "true");
        }

        return request("/api/admin/data", {
            method: "POST",
            body: JSON.stringify(Object.assign({ action: action }, payload || {})),
        })
            .then(function () {
                toast(ACT_WORDS[action] || action.replace(/-/g, " "));
                return load();
            })
            .catch(function (error) {
                toast("Not done: " + describeFailure(error));
            })
            .then(function () {
                state.busy = false;
                if (button && button.isConnected) {
                    button.disabled = false;
                    button.removeAttribute("data-busy");
                }
            });
    }

    /* Deleting an address cannot be undone, and the table has a Delete link on
       every row at the far right of it — one slip away from the row above.
       Revoking a grant is reversible (the row stays and can be re-granted);
       deletion is not, so only deletion asks. Asking in the page rather than
       with window.confirm keeps the question in the same typeface as the rest
       of it. */
    /* The link again, without touching the history.
     *
     * The API rotates the token on the existing row and answers with the new
     * one, which the panel shows in the same reveal block a fresh grant uses —
     * one place to copy from, whether the grant is three seconds old or three
     * weeks. */
    function reissue(row, button) {
        if (state.busy) return;
        state.busy = true;
        button.disabled = true;

        request("/api/admin/data", {
            method: "POST",
            body: JSON.stringify({ action: "reissue-dev", id: row.id }),
        })
            .then(function (data) {
                var link = location.origin + "/api/admin/grant-dev?token=" + encodeURIComponent(data.token);
                els.grantResult.hidden = false;
                els.grantLink.textContent = link;
                els.grantLink.setAttribute("data-link", link);
                els.grantError.textContent = "";
                toast("New link for " + data.email);
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(link).catch(function () { /* the field is right there */ });
                }
                return load();
            })
            .catch(function (error) {
                toast("Could not re-issue: " + describeFailure(error));
            })
            .then(function () {
                state.busy = false;
                if (button.isConnected) button.disabled = false;
            });
    }

    function confirmDelete(row, what, run) {
        var line = row.querySelector("td:last-child");
        if (!line) { run(); return; }
        line.innerHTML = "";
        var yes = el("button", { class: "admin-link admin-link--danger", type: "button", text: "Delete it" });
        var no = el("button", { class: "admin-link", type: "button", text: "Keep" });
        var ask = el("span", { class: "admin-hint", text: what + "?" });
        line.appendChild(ask);
        line.appendChild(document.createTextNode(" "));
        line.appendChild(yes);
        line.appendChild(document.createTextNode(" "));
        line.appendChild(no);
        yes.addEventListener("click", function () { yes.disabled = true; run(); });
        no.addEventListener("click", function () { load(); });
        no.focus();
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

    /* Everything the deployment knows, as one file. The CSV is the mailing
       list; this is the backup, and the two are different things. */
    function exportAll() {
        request("/api/admin/data", {
            method: "POST",
            body: JSON.stringify({ action: "export-all" }),
        })
            .then(function (data) {
                if (!data.json) throw new Error("empty");
                var blob = new Blob([data.json], { type: "application/json;charset=utf-8" });
                var url = URL.createObjectURL(blob);
                var a = document.createElement("a");
                a.href = url;
                a.download = "stilledev-backup-" + new Date().toISOString().slice(0, 10) + ".json";
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
                toast("Backup downloaded");
            })
            .catch(function (error) { toast("Backup failed: " + describeFailure(error)); });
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
            if (els.releaseFill) els.releaseFill.style.width = "0%";
            return;
        }
        var at = new Date(release.releaseAt);
        els.releaseValue.textContent = at.toLocaleString("en-GB", {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm",
        }) + " · Europe/Stockholm";

        var note = "";
        var progress = 0;

        if (release.preLaunch === false) {
            note = "The site is open. The gate is over and the countdown is gone.";
            progress = 100;
        } else if (release.mode === "locked") {
            note = "Held closed by hand: STILLEDEV_PRELAUNCH_MODE is \"locked\", so the date is ignored.";
        } else {
            var left = new Date(release.releaseAt).getTime() - Date.now();
            if (left > 0) {
                var days = Math.floor(left / 86400000);
                var hours = Math.floor((left % 86400000) / 3600000);
                var minutes = Math.floor((left % 3600000) / 60000);
                note = "Opens by itself in " + days + " d " + hours + " h " + minutes + " m. Nothing has to be done.";
                progress = releaseProgress(release, left);
            } else {
                note = "The release instant has passed. The next request opens the site.";
                progress = 100;
            }
        }
        if (els.releaseNote) els.releaseNote.textContent = note;
        if (els.releaseFill) els.releaseFill.style.width = Math.max(0, Math.min(100, progress)) + "%";
    }

    /* How far along the wait is, as a fraction.
     *
     * There is no "started at" timestamp in the environment, so the bar cannot
     * be a true percentage of the project. What it can be is the shape of the
     * wait: a ninety-day window ending at the release, which is the honest way
     * to draw a progress bar for something whose start nobody recorded. Past
     * ninety days it reads as nearly empty, which is also true. */
    var PROGRESS_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

    function releaseProgress(release, leftMs) {
        if (release.mode === "locked") return 0;
        var fraction = 1 - (leftMs / PROGRESS_WINDOW_MS);
        return Math.round(Math.max(2, Math.min(100, fraction * 100)));
    }

    /* A heartbeat: refresh the "in 12 d 4 h" line and the bar every minute, so
       a panel left open overnight does not still claim yesterday's count. */
    function startTicker() {
        if (startTicker._timer) return;
        startTicker._timer = window.setInterval(function () {
            if (!state.data || !state.data.release) return;
            renderReleaseBanner(state.data.release);
        }, 60000);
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
        els.releaseFill = $("[data-release-fill]");

        // Visitors
        els.visitEmpty = $("[data-visit-empty]");
        els.visitEmptyText = $("[data-visit-empty-text]");
        els.visitSql = $("[data-visit-sql]");
        els.visitGrid = $("[data-visit-grid]");
        els.visitSources = $("[data-visit-sources]");
        els.visitDays = $("[data-visit-days]");
        els.visitPaths = $("[data-visit-paths]");
        els.visitPathsWrap = $("[data-visit-paths-wrap]");
        els.visitToday = $("[data-visit-today]");
        els.visitMonth = $("[data-visit-month]");
        els.visitAvg = $("[data-visit-avg]");
        els.visitUnique = $("[data-visit-unique]");

        // Seeing the site the way a visitor does
        els.viewAsLine = $("[data-viewas-line]");
        els.viewAsLink = $("[data-viewas-link]");
        els.viewAsOff = $("[data-viewas-off]");

        if (!els.gate || !els.panel) return;

        els.loginForm.addEventListener("submit", login);
        els.signout.addEventListener("click", signout);
        $("[data-devmode]").addEventListener("click", devmode);

        // Seeing the visitor's site, and coming back from it.
        if (els.viewAsLink) {
            els.viewAsLink.addEventListener("click", function () {
                // Set the cookie before the tab opens, so the new tab reads as
                // a visitor from its first request rather than showing the
                // owner the unlocked site and then correcting itself.
                setPreview(true);
            });
        }
        if (els.viewAsOff) {
            els.viewAsOff.addEventListener("click", function () {
                setPreview(false);
            });
        }
        els.grantForm.addEventListener("submit", grant);
        $("[data-copy]").addEventListener("click", copyLink);
        $("[data-export]").addEventListener("click", exportCsv);
        var all = $("[data-export-all]");
        if (all) all.addEventListener("click", exportAll);
        $("[data-mark-all]").addEventListener("click", markAll);
        $("[data-copy-list]").addEventListener("click", copyList);
        if (els.signupSearch) {
            els.signupSearch.addEventListener("input", function () {
                state.filter = els.signupSearch.value || "";
                filterSignups();
            });
        }
        if (els.reveal) els.reveal.addEventListener("click", toggleReveal);

        shortcuts();
        startTicker();
        check();
    }

    /* ---------------------------------------------------------------- *
     * Keyboard
     * ---------------------------------------------------------------- *
     *
     * A page used by one person, often, is worth learning. Two keys:
     *
     *   /   put the cursor in the release-list filter from anywhere
     *   Esc leave whatever field you are in, or clear the filter
     *
     * Both are ignored while a modifier is held, so the browser's own
     * shortcuts are untouched, and "/" is ignored inside a field — typing a
     * slash in an email filter has to type a slash. */
    function shortcuts() {
        document.addEventListener("keydown", function (event) {
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            var active = document.activeElement;
            var typing = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);

            if (event.key === "/" && !typing && els.signupSearch && !els.panel.hidden) {
                event.preventDefault();
                els.signupSearch.focus();
                return;
            }

            if (event.key === "Escape") {
                if (typing && active === els.signupSearch && active.value) {
                    // First Esc empties the field, a second leaves it. Clearing
                    // a filter is the thing that is wanted far more often.
                    active.value = "";
                    state.filter = "";
                    filterSignups();
                    return;
                }
                if (typing) active.blur();
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
        boot();
    }
})();
