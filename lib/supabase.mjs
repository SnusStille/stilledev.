// © 2026 Stilledev. All rights reserved.
//
// Talks to Supabase over its REST interface using nothing but fetch.
//
// No @supabase/supabase-js, on purpose. This project has no root package.json,
// and the client library is a large dependency to add to a static site build
// for what amounts to a handful of authenticated HTTP requests. The REST API is
// stable and the calls are short enough to read.
//
// SERVER ONLY. Both functions here use the service role key, which bypasses Row
// Level Security entirely. It must never be placed in anything the browser
// receives. The anon key is different — it is public by design and is protected
// by the policies in supabase/schema.sql.

const TIMEOUT_MS = 8000;

/**
 * Trimmed, because a value pasted from a dashboard very often carries a
 * trailing newline or space. Left in, the URL still looks configured while
 * every request goes to a host that does not exist — and the panel reports
 * "could not load" instead of "the value has a stray character in it".
 */
function baseUrl() {
    const raw = process.env.SUPABASE_URL;
    if (!raw) return "";
    return raw.trim().replace(/\/+$/, "");
}

function serviceKey() {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
}

export function isConfigured() {
    return Boolean(baseUrl() && serviceKey());
}

function endpoint(table, query = "") {
    const url = baseUrl();
    if (!url) throw new Error("SUPABASE_URL is not configured");
    return `${url}/rest/v1/${table}${query}`;
}

async function call(table, { method = "GET", query = "", body, prefer = "" } = {}) {
    const key = serviceKey();
    if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(endpoint(table, query), {
            method,
            headers: {
                apikey: key,
                Authorization: `Bearer ${key}`,
                "Content-Type": "application/json",
                Prefer: prefer || "return=representation",
            },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: controller.signal,
            cache: "no-store",
        });

        const text = await response.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = text;
            }
        }

        if (!response.ok) {
            const message = (data && (data.message || data.error_description || data.error)) || `HTTP ${response.status}`;
            const error = new Error(message);
            error.status = response.status;
            throw error;
        }

        return data;
    } finally {
        clearTimeout(timer);
    }
}

export const db = {
    /** Insert one row and return it. Throws with `status` set. */
    insert(table, row) {
        return call(table, { method: "POST", body: row });
    },

    /** Select rows. `query` is a PostgREST query string, e.g. "?select=*&limit=10". */
    select(table, query = "") {
        return call(table, { method: "GET", query });
    },

    /**
     * Insert a row, or merge it into the row with the same conflict key.
     *
     * Presence is the first thing on this site that is written repeatedly by
     * the same person: one row per open tab, refreshed every twenty seconds.
     * An insert would need a read first and would still race two tabs, so the
     * database does the merge. `onConflict` names the unique column; the
     * `Prefer` header is what turns POST into an upsert in PostgREST.
     */
    upsert(table, row, { onConflict = "" } = {}) {
        const query = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
        return call(table, {
            method: "POST",
            query,
            body: row,
            prefer: "resolution=merge-duplicates,return=minimal",
        });
    },

    patch(table, query, patch) {
        return call(table, { method: "PATCH", query, body: patch });
    },

    remove(table, query) {
        return call(table, { method: "DELETE", query });
    },

    /** Count matching rows without fetching them. */
    async count(table, query = "") {
        const key = serviceKey();
        const response = await fetch(endpoint(table, query), {
            method: "HEAD",
            headers: {
                apikey: key,
                Authorization: `Bearer ${key}`,
                Prefer: "count=exact",
            },
            cache: "no-store",
        });
        const range = response.headers.get("content-range") || "";
        const total = range.split("/")[1];
        return Number(total || 0);
    },
};

/**
 * Removes an email from a message body before it is written anywhere.
 *
 * Signup addresses are personal data. They belong in the database and nowhere
 * else — not in a log line, not in an error message, not in an audit entry.
 */
export function redact(value) {
    if (typeof value !== "string") return value;
    return value.replace(
        /([a-z0-9._%+-])[a-z0-9._%+-]*(@[a-z0-9.-]+\.[a-z]{2,})/gi,
        (_, first, domain) => `${first}***${domain}`,
    );
}
