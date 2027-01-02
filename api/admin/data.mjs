// © 2026 Stilledev. All rights reserved.
//
// GET    /api/admin/data                 everything the panel shows
// POST   /api/admin/data   { action }    mutations
//
// Owner only. Every request is checked against the signed session cookie before
// anything else happens; there is no path here that reads the database without
// a verified owner session, and the service role key never leaves this file.
//
// Actions:
//
//   revoke-dev    { id }        a guest developer loses the full site
//   delete-dev    { id }        remove the grant entirely
//   set-notified  { ids: [] }   mark addresses as having been told
//   delete-signup { id }        remove an address
//   export        —             returns the list as CSV text
//   set-release   { mode?, releaseAt?, reset? }
//                               the panel's override of the release
//   send-release-email —        the opening email, to the un-notified

import { manageContact } from "../../lib/contact.mjs";
import { notify } from "../../lib/studio.mjs";
import { header, origin } from "../../lib/request.mjs";
import { verifySession, ROLE, devToken } from "../../lib/session.mjs";
import { report as visitReport, today } from "../../lib/visits.mjs";
import { snapshot as presenceSnapshot, replyStats } from "../../lib/presence.mjs";
import { db, isConfigured } from "../../lib/supabase.mjs";
import { COOKIE, releaseInfo, effectiveRelease, rowsToOverride } from "../../lib/release.mjs";
import readJsonBody from "../../lib/body.mjs";
import { cookie as readCookie, query as readQuery } from "../../lib/request.mjs";
import { writeTo, isNodeResponse } from "../../lib/respond.mjs";

function json(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store, private",
            Vary: "Cookie",
        },
    });
}

/**
 * Page views since a day, or null when there is no table to read.
 *
 * The distinction is the whole reason this is a function. A missing table and
 * an empty table produce the same empty array from PostgREST, and the panel
 * has to say two different things about them: "no one has visited yet" is a
 * fact about the site, "run this SQL" is a fact about the deploy. Swallowing
 * the error into an empty list would turn the second into the first, and the
 * owner would conclude the site had no visitors.
 *
 * 404 is PostgREST's answer for a table that does not exist (PGRST205). Any
 * other failure is a real one and is re-thrown, because guessing that a broken
 * query means "no data" is how a report quietly lies.
 */
async function visits(from, days) {
    const since = new Date(`${from}T00:00:00Z`);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const query =
        `?select=day,path,source,visitor&day=gte.${since.toISOString().slice(0, 10)}` +
        "&order=day.asc&limit=20000";
    try {
        const rows = await db.select("visits", query);
        return Array.isArray(rows) ? rows : [];
    } catch (error) {
        if (error?.status === 404 || /PGRST205|does not exist|schema cache/i.test(String(error?.message || ""))) {
            return null;
        }
        throw error;
    }
}

const readBody = readJsonBody;

const cookie = readCookie;

function isOwner(request) {
    const token = cookie(request, COOKIE.session);
    if (!token) return false;
    const session = verifySession(token);
    return Boolean(session && session.role === ROLE.owner);
}

function csv(rows, columns) {
    const escape = value => {
        const text = value === null || value === undefined ? "" : String(value);
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = [columns.join(",")];
    for (const row of rows) lines.push(columns.map(column => escape(row[column])).join(","));
    return lines.join("\n");
}

async function handler(request) {
    if (!isOwner(request)) {
        return json(401, { error: "unauthorized" });
    }

    const release = (() => {
        try {
            return releaseInfo();
        } catch {
            return null;
        }
    })();

    /* Without Supabase the panel is not useless — sign-in works, the release
     * clock works, the deploy works — so it must not be blank. It used to
     * answer 503 before anything else was read, which left a signed-in owner
     * looking at four empty tables and one line saying the server was not
     * configured, with no way to tell which of the two variables was missing
     * or whether either had been seen at all.
     *
     * A GET now always answers with what it does have, and names what it does
     * not: `supabase: "missing"` is a fact the panel can render as an
     * instruction. A POST still refuses, because a write is the one thing that
     * genuinely cannot happen without a database. */
    const configured = isConfigured();
    if (!configured && request.method !== "GET") {
        return json(503, { error: "supabase_not_configured" });
    }

    if (!configured) {
        return json(200, {
            ok: true,
            supabase: "missing",
            release,
            counts: { signups: 0, notified: 0, pending: 0, devs: 0, activeDevs: 0, messagesPending: 0, messagesAnswered: 0 },
            signups: [],
            devs: [],
            events: [],
            messages: null,
            reply: replyStats([]),
            presence: { available: false, supabase: "missing", online: 0, idle: 0, paths: [], staff: { state: "unknown" }, reply: replyStats([]) },
        });
    }

    try {
        /* The live poll. The panel asks for this every ten seconds while
         * it is open, so it must not read the six tables the full snapshot
         * reads. One presence query, one reply average, no visitor lists. */
        if (request.method === "GET" && readQuery(request, "live") === "1") {
            const presence = await presenceSnapshot();
            return json(200, { ok: true, presence });
        }

        if (request.method === "GET") {
            const [signups, devs, events, configRows, visitRows, messageRows, presence, leads] = await Promise.all([
                db.select("release_signups", "?select=*&order=created_at.desc&limit=2000"),
                db.select("dev_access", "?select=*&order=created_at.desc&limit=500"),
                db.select("admin_events", "?select=*&order=created_at.desc&limit=100"),
                // The panel's release override, when the table exists — the
                // panel edits it, the gate and the visitor's clock read it.
                db.select("site_config", "?select=key,value&limit=20").catch(() => null),
                // The last sixty days, which is what the chart shows plus the
                // month before it. Older rows stay in the table and are counted
                // by nothing — a report that reads the whole table gets slower
                // every week for a chart that never gets wider.
                visits(today(), 60),
                // Private messages, for the reply-time average and the
                // "waiting" list. A missing table is null, not an empty list,
                // for the same reason a missing visits table is.
                db.select("messages", "?select=id,name,email,body,created_at,answered_at&request_id=not.is.null&email=not.is.null&order=created_at.desc&limit=300")
                    .catch(function (error) {
                        if (error?.status === 404 || /PGRST205|does not exist|schema cache/i.test(String(error?.message || ""))) return null;
                        throw error;
                    }),
                // The live picture rides along on a full refresh so the panel
                // does not open with an empty "on the site now" for fifteen
                // seconds. The poll keeps it current afterwards.
                presenceSnapshot(),
                db.select("stille_leads","?select=created_at,answered_at&stage=neq.closed&order=created_at.desc&limit=1000").catch(()=>[]),
            ]);

            const list = Array.isArray(signups) ? signups : [];
            const guests = Array.isArray(devs) ? devs : [];
            const messages = Array.isArray(messageRows) ? messageRows : null;
            const reply = replyStats([...(messages || []), ...(Array.isArray(leads)?leads:[])]);

            return json(200, {
                ok: true,
                supabase: "ok",
                // What the site is actually running: the deploy's values
                // unless a site_config row here says otherwise.
                release: effectiveRelease(rowsToOverride(configRows)),
                counts: {
                    signups: list.length,
                    notified: list.filter(row => row.notified).length,
                    pending: list.filter(row => !row.notified).length,
                    devs: guests.length,
                    activeDevs: guests.filter(row => row.active && !row.revoked_at).length,
                    messagesPending: reply.pending,
                    messagesAnswered: reply.answered,
                },
                signups: list,
                devs: guests.map(row => ({
                    id: row.id,
                    email: row.email,
                    label: row.label,
                    active: row.active && !row.revoked_at,
                    expires_at: row.expires_at,
                    last_used_at: row.last_used_at,
                    use_count: row.use_count,
                    created_at: row.created_at,
                    // The token itself is never sent to the browser once created.
                    token: null,
                })),
                events: Array.isArray(events) ? events : [],
                // null means "there is no visits table yet", which the panel
                // renders as one sentence naming the SQL to run. An empty
                // report and a missing table look identical in a chart and
                // mean completely different things.
                visits: visitRows === null ? null : visitReport(visitRows, { days: 30 }),
                messages,
                reply,
                presence,
            });
        }

        if (request.method === "POST") {
            const body = await readBody(request);
            const action = String(body.action || "");

            if (action.startsWith("order-")) {
                if (!header(request,"origin") || header(request,"origin") !== origin(request) ||
                    !/^application\/json\b/i.test(header(request,"content-type")||"")) return json(403,{error:"origin"});
                const { manageOrder } = await import("../../ecosystem/runtime.mjs");
                const {status,data}=await manageOrder(body);
                return json(status,data);
            }
            if (action.startsWith("crm-")) {
                if (!header(request,"origin") || header(request,"origin") !== origin(request)) return json(403,{error:"origin"});
                const {status,data}=await manageContact(body);
                return json(status,data);
            }
            if (action.startsWith("brief-")) {
                if (!header(request,"origin") || header(request,"origin") !== origin(request)) return json(403,{error:"origin"});
                if (action === "brief-list") {
                    const offset = Number.isSafeInteger(body.offset) && body.offset > 0 ? body.offset : 0;
                    const rows = await db.select("stille_requests","?select=thread_id,customer_name,submitted_at,notified_at,stille_threads(estimate)&order=submitted_at.desc&limit=25&offset="+offset);
                    return json(200,{rows});
                }
                const id = body.id;
                if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return json(400,{error:"id"});
                const [row] = await db.select("stille_requests","?thread_id=eq."+id+"&select=*,stille_threads(specification,estimate)");
                if (!row) return json(404,{error:"missing"});
                if (action === "brief-read") {
                    const { specification, estimate } = row.stille_threads;
                    return json(200,{row:{...row,stille_threads:{specification,estimate}}});
                }
                if (action === "brief-delete") {
                    await db.remove("stille_threads","?id=eq."+id+"&token_hash=is.null");
                    return json(200,{ok:true});
                }
                if (action === "brief-retry" && !row.notified_at) {
                    await notify(id,row.stille_threads?.estimate?.service);
                    return json(200,{ok:true});
                }
                return json(400,{error:"invalid_action"});
            }

            if (action === "revoke-dev") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });
                await db.patch("dev_access", `?id=eq.${encodeURIComponent(id)}`, {
                    active: false,
                    revoked_at: new Date().toISOString(),
                });
                await db.insert("admin_events", { action: "revoke-dev", detail: { id } });
                return json(200, { ok: true });
            }

            if (action === "delete-dev") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });
                await db.remove("dev_access", `?id=eq.${encodeURIComponent(id)}`);
                await db.insert("admin_events", { action: "delete-dev", detail: { id } });
                return json(200, { ok: true });
            }

            if (action === "delete-signup") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });
                await db.remove("release_signups", `?id=eq.${encodeURIComponent(id)}`);
                await db.insert("admin_events", { action: "delete-signup", detail: { id } });
                return json(200, { ok: true });
            }

            if (action === "set-notified") {
                const ids = Array.isArray(body.ids) ? body.ids.slice(0, 2000).map(String) : [];
                if (!ids.length) return json(400, { error: "missing_ids" });
                const filter = ids.map(id => `"${id.replace(/"/g, "")}"`).join(",");
                await db.patch("release_signups", `?id=in.(${encodeURIComponent(filter)})`, {
                    notified: true,
                    notified_at: new Date().toISOString(),
                });
                await db.insert("admin_events", { action: "set-notified", detail: { count: ids.length } });
                return json(200, { ok: true, count: ids.length });
            }

            /* A message has been answered, in the owner's own mail client.
             * The panel cannot see that inbox, so the owner says so with one
             * click; the interval it records is the only honest way to know
             * how long a reply took. */
            if (action === "mark-answered") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });
                await db.patch("messages", `?request_id=not.is.null&email=not.is.null&id=eq.${encodeURIComponent(id)}`, {
                    answered_at: new Date().toISOString(),
                });
                await db.insert("admin_events", { action: "mark-answered", detail: { id } });
                return json(200, { ok: true });
            }

            if (action === "delete-message") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });
                await db.remove("messages", `?request_id=not.is.null&email=not.is.null&id=eq.${encodeURIComponent(id)}`);
                await db.insert("admin_events", { action: "delete-message", detail: { id } });
                return json(200, { ok: true });
            }

            if (action === "export") {
                const rows = await db.select("release_signups", "?select=email,created_at,notified&order=created_at.asc");
                const text = csv(Array.isArray(rows) ? rows : [], ["email", "created_at", "notified"]);
                await db.insert("admin_events", { action: "export", detail: { count: Array.isArray(rows) ? rows.length : 0 } });
                return json(200, { ok: true, csv: text });
            }

            /* Everything, in one file.
             *
             * "Export CSV" answers the visitor's question: who is on the list.
             * It does not answer the owner's, which is what this deployment
             * knows about itself — the grants, the activity, and the release
             * configuration as it stood when the file was written. That is the
             * difference between a mailing list and a backup, and until now
             * there was no way to get the second one out of the panel at all.
             *
             * JSON rather than CSV, because the three tables have nothing in
             * common: one file with three sections cannot be a table. */
            if (action === "export-all") {
                const [signupRows, devRows, eventRows] = await Promise.all([
                    db.select("release_signups", "?select=*&order=created_at.asc"),
                    db.select("dev_access", "?select=id,email,label,active,expires_at,last_used_at,use_count,created_at,revoked_at&order=created_at.asc"),
                    db.select("admin_events", "?select=*&order=created_at.asc"),
                ]);
                // The grant tokens are deliberately absent. The file is a
                // record of what was done, not a set of working keys.
                const file = {
                    exportedAt: new Date().toISOString(),
                    release,
                    counts: {
                        signups: Array.isArray(signupRows) ? signupRows.length : 0,
                        devs: Array.isArray(devRows) ? devRows.length : 0,
                        events: Array.isArray(eventRows) ? eventRows.length : 0,
                    },
                    signups: Array.isArray(signupRows) ? signupRows : [],
                    devs: Array.isArray(devRows) ? devRows : [],
                    events: Array.isArray(eventRows) ? eventRows : [],
                };
                await db.insert("admin_events", {
                    action: "export-all",
                    detail: { signups: file.counts.signups, devs: file.counts.devs },
                });
                return json(200, { ok: true, json: JSON.stringify(file, null, 2) });
            }

            /* Re-issue the link for a grant that already exists.
             *
             * A grant's token is generated once, at grant time, and the panel
             * shows it exactly once — after that it is null by design, because
             * a token that can be read later is a token that can be leaked
             * later. Which is correct, and which made the single most ordinary
             * thing about a grant impossible: someone loses the email, and the
             * only way to help them is to delete the grant and make a new one,
             * losing its history.
             *
             * A new token on the same row keeps the history and rotates the
             * secret, which is what "send me the link again" should have meant
             * all along. */
            if (action === "reissue-dev") {
                const id = String(body.id || "");
                if (!id) return json(400, { error: "missing_id" });

                const found = await db.select(
                    "dev_access",
                    `?id=eq.${encodeURIComponent(id)}&select=id,email,expires_at&limit=1`,
                );
                const row = Array.isArray(found) ? found[0] : null;
                if (!row) return json(404, { error: "not_found" });

                const token = devToken();
                await db.patch("dev_access", `?id=eq.${encodeURIComponent(id)}`, {
                    token,
                    active: true,
                    revoked_at: null,
                });
                await db.insert("admin_events", {
                    action: "reissue-dev",
                    detail: { id },
                });
                return json(200, {
                    ok: true,
                    email: row.email,
                    expires_at: row.expires_at,
                    token,
                });
            }

            /* The panel's word about the release, stored as site_config rows
             * that the gate, /api/config and the visitor's clock all read.
             *
             * A value equal to the deploy's environment deletes its row
             * instead of storing it: writing the status quo back would freeze
             * it against every future deploy, and "overridden" would stop
             * meaning anything. { reset: true } clears both rows outright. */
            if (action === "set-release") {
                const envMode = (process.env.STILLEDEV_PRELAUNCH_MODE || "auto").trim().toLowerCase();
                const envAt = process.env.STILLEDEV_RELEASE_AT || "2027-01-15T00:00:00+01:00";
                const desired = {};

                if (body.reset) {
                    desired.mode = null;
                    desired.release_at = null;
                } else {
                    if (body.mode !== undefined) {
                        const mode = String(body.mode).trim().toLowerCase();
                        if (!["auto", "locked", "live"].includes(mode)) {
                            return json(400, { error: "bad_mode" });
                        }
                        desired.mode = mode;
                    }
                    if (body.releaseAt !== undefined) {
                        let raw = String(body.releaseAt).trim();
                        if (!raw) return json(400, { error: "bad_date" });
                        // A datetime-local value carries no offset, and
                        // Date.parse would read it as UTC — an hour (or a
                        // whole day, for a midnight release) adrift. The
                        // release is a wall-clock date in the site's own
                        // zone, so the offset of the value being replaced is
                        // appended before anything parses it.
                        if (!/(?:Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
                            const tail = /(?:Z|[+-]\d{2}:?\d{2})$/.exec(envAt);
                            raw += tail ? tail[0] : "+01:00";
                        }
                        if (Number.isNaN(Date.parse(raw))) return json(400, { error: "bad_date" });
                        desired.release_at = raw;
                    }
                }

                for (const key of ["mode", "release_at"]) {
                    if (!(key in desired)) continue;
                    const value = desired[key];
                    const envValue = key === "mode" ? envMode : envAt;
                    const shouldBeSet = value !== null && value !== envValue;
                    await db.remove("site_config", `?key=eq.${key}`).catch(() => {});
                    if (shouldBeSet) await db.insert("site_config", { key, value });
                }

                await db.insert("admin_events", {
                    action: "set-release",
                    detail: {
                        mode: body.mode ?? null,
                        releaseAt: body.releaseAt ?? null,
                        reset: Boolean(body.reset),
                    },
                });
                return json(200, { ok: true });
            }

            /* The opening email, to everyone still marked un-notified.
             *
             * One address at a time through Resend — the same transport the
             * contact form uses — capped at two hundred per call so a long
             * list cannot spend the function's whole time budget in one go;
             * the panel says how many went out and how many are left, and
             * pressing the button again continues where it stopped. Every
             * successful send is marked, so a retry never doubles up: the
             * promise is one email, and a resend of the same news to the
             * same inbox is how that promise breaks. */
            if (action === "send-release-email") {
                const key = process.env.RESEND_API_KEY;
                const from = process.env.CONTACT_FROM_EMAIL;
                if (!key || !from) return json(503, { error: "email_not_configured" });

                const rows = await db.select(
                    "release_signups",
                    "?select=id,email&notified=eq.false&order=created_at.asc&limit=200",
                );
                const list = Array.isArray(rows) ? rows : [];
                if (!list.length) return json(200, { ok: true, sent: 0, failed: 0, note: "nobody_left" });

                const configRows = await db.select("site_config", "?select=key,value&limit=20").catch(() => null);
                const effective = effectiveRelease(rowsToOverride(configRows));
                const date = String(effective.releaseAt || "").slice(0, 10);
                const subject = date ? `Stilledev opens ${date}` : "Stilledev opens";
                const text = [
                    date ? `Stilledev opens on ${date}.` : "Stilledev opens soon.",
                    "",
                    "The site opens by itself at that moment — there is nothing to do.",
                    "",
                    "— Stilledev",
                    "https://stilledev.se",
                ].join("\n");

                const delivered = [];
                let sent = 0;
                for (let i = 0; i < list.length; i += 8) {
                    const batch = list.slice(i, i + 8);
                    await Promise.all(batch.map(async row => {
                        try {
                            const answer = await fetch("https://api.resend.com/emails", {
                                method: "POST",
                                headers: {
                                    Authorization: `Bearer ${key}`,
                                    "Content-Type": "application/json",
                                },
                                body: JSON.stringify({ from, to: [row.email], subject, text }),
                                signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout
                                    ? AbortSignal.timeout(8000)
                                    : undefined,
                            });
                            if (answer.ok) {
                                sent += 1;
                                delivered.push(row.id);
                            }
                        } catch {
                            /* counted as failed below; the address stays un-notified */
                        }
                    }));
                }

                if (delivered.length) {
                    const filter = delivered.map(id => `"${id.replace(/"/g, "")}"`).join(",");
                    await db.patch("release_signups", `?id=in.(${encodeURIComponent(filter)})`, {
                        notified: true,
                        notified_at: new Date().toISOString(),
                    });
                }

                const failed = list.length - sent;
                await db.insert("admin_events", { action: "send-release-email", detail: { sent, failed } });
                return json(200, { ok: true, sent, failed, remaining: failed });
            }

            return json(400, { error: "unknown_action" });
        }

        return json(405, { error: "method_not_allowed" });
    } catch (error) {
        console.error("[admin] data failed:", String(error.message || "").slice(0, 200));

        // A failed read is not the same as a failed request. The panel can do
        // nothing with a 500 except print a sentence, and that sentence used to
        // be "the server is not configured" even when it was configured and
        // Supabase had simply answered 401. Answering 200 with what is known
        // plus the reason lets the panel say which of those it is.
        if (request.method === "GET") {
            const cause = error && error.status === 401
                ? "unauthorized"
                : error && error.status === 404
                    ? "missing_table"
                    : "failed";
            return json(200, {
                ok: true,
                supabase: "error",
                supabaseReason: cause,
                supabaseMessage: String(error && error.message || "").slice(0, 200),
                release,
                counts: { signups: 0, notified: 0, pending: 0, devs: 0, activeDevs: 0 },
                signups: [],
                devs: [],
                events: [],
            });
        }
        return json(500, { error: "failed" });
    }
}

// The shape Vercel's Node runtime accepts: a plain function taking
// (request, response) that writes for itself. A Response is still returned
// untouched on a Web runtime, where there is no response to write to.
// See lib/respond.mjs for why this is not optional on this project.
export default function exported(request, response) {
    const result = handler(request, response);
    if (!isNodeResponse(response)) return result;
    Promise.resolve(result).then(function (answer) {
        if (answer instanceof Response) writeTo(response, answer);
    }).catch(function (error) {
        if (response.writableEnded || response.headersSent) return;
        response.statusCode = 500;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.end(JSON.stringify({ error: "handler_failed", detail: String(error && error.message).slice(0, 160) }));
    });
}
