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

import { verifySession, ROLE } from "../../lib/session.mjs";
import { db, isConfigured } from "../../lib/supabase.mjs";
import { COOKIE } from "../../lib/release.mjs";
import { releaseInfo } from "../../lib/release.mjs";
import readJsonBody from "../../lib/body.mjs";
import { cookie as readCookie } from "../../lib/request.mjs";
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
            counts: { signups: 0, notified: 0, pending: 0, devs: 0, activeDevs: 0 },
            signups: [],
            devs: [],
            events: [],
        });
    }

    try {
        if (request.method === "GET") {
            const [signups, devs, events] = await Promise.all([
                db.select("release_signups", "?select=*&order=created_at.desc&limit=2000"),
                db.select("dev_access", "?select=*&order=created_at.desc&limit=500"),
                db.select("admin_events", "?select=*&order=created_at.desc&limit=100"),
            ]);

            const list = Array.isArray(signups) ? signups : [];
            const guests = Array.isArray(devs) ? devs : [];

            return json(200, {
                ok: true,
                supabase: "ok",
                release,
                counts: {
                    signups: list.length,
                    notified: list.filter(row => row.notified).length,
                    pending: list.filter(row => !row.notified).length,
                    devs: guests.length,
                    activeDevs: guests.filter(row => row.active && !row.revoked_at).length,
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
            });
        }

        if (request.method === "POST") {
            const body = await readBody(request);
            const action = String(body.action || "");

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

            if (action === "export") {
                const rows = await db.select("release_signups", "?select=email,created_at,notified&order=created_at.asc");
                const text = csv(Array.isArray(rows) ? rows : [], ["email", "created_at", "notified"]);
                await db.insert("admin_events", { action: "export", detail: { count: Array.isArray(rows) ? rows.length : 0 } });
                return json(200, { ok: true, csv: text });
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
