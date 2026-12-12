#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
//
// The two additions to /api/admin/data, exercised rather than described.
//
// scripts/test-admin-routes.mjs reads the source and asserts that the new
// branches are there. That is worth having and it is not the same thing as
// knowing they work: a handler can contain the right strings and still answer
// the wrong thing, which is exactly how the Devmode fault survived a suite of
// 334 passing checks.
//
// So this file runs the real handler against a stand-in Supabase and asks what
// came back. Twelve of the thirteen checks fail against a handler that only
// looks correct, and the thirteenth — the 404 — is the one that caught a
// stand-in which answered every query, which is a reminder that a fake that
// agrees with everything proves nothing.
//
process.env.STILLEDEV_SESSION_SECRET = "x".repeat(40);
process.env.SUPABASE_URL = "https://fake.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";

const calls = [];
const rows = {
    dev_access: [{ id: "g1", email: "a@b.se", expires_at: null, created_at: "2026-01-01T00:00:00Z" }],
    release_signups: [{ id: "s1", email: "c@d.se", created_at: "2026-01-02T00:00:00Z", notified: false }],
    admin_events: [],
};

globalThis.fetch = async (url, options = {}) => {
    const method = options.method || "GET";
    calls.push({ method, url, body: options.body ? JSON.parse(options.body) : null });
    const table = String(url).match(/rest\/v1\/([a-z_]+)/)?.[1];
    let body;
    if (method === "POST" && table === "admin_events") {
        body = { ...(options.body ? JSON.parse(options.body) : {}), id: "n" + calls.length };
    } else if (method === "GET" && table === "dev_access") {
        // Respektera id-filtret, annars hittar koden "g1" varje gång och 404-
        // grenen testas aldrig. En fejk som svarar ja på allt bevisar inget.
        const wanted = /id=eq\.([^&]+)/.exec(String(url))?.[1];
        body = wanted ? (rows[table] ?? []).filter(r => r.id === decodeURIComponent(wanted)) : (rows[table] ?? []);
    } else {
        body = rows[table] ?? [];
    }
    return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
    });
};

const { createSession } = await import("/home/user/stilledev./lib/session.mjs");
const token = createSession();
const mod = (await import("/home/user/stilledev./api/admin/data.mjs")).default;

function post(action, extra = {}) {
    return mod(new Request("https://x/api/admin/data", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `stilledev_dev=${encodeURIComponent(token)}` },
        body: JSON.stringify({ action, ...extra }),
    }));
}

let pass = 0, fail = 0;
const check = (label, cond, detail = "") => {
    if (cond) { pass++; console.log(`  ok    ${label}${detail ? " — " + detail : ""}`); }
    else { fail++; console.log(`  FAIL  ${label}${detail ? " — " + detail : ""}`); }
};

// 1. export-all
calls.length = 0;
let res = await post("export-all");
let body = await res.json();
check("export-all svarar 200", res.status === 200, String(res.status));
check("export-all ger JSON-text", typeof body.json === "string" && body.json.startsWith("{"));
const parsed = JSON.parse(body.json || "{}");
check("filen har tre sektioner", Array.isArray(parsed.signups) && Array.isArray(parsed.devs) && Array.isArray(parsed.events));
check("filen har en tidsstämpel", typeof parsed.exportedAt === "string");
const tokenInFile = /token/.test(JSON.stringify(parsed.devs));
check("filen innehåller ingen grant-token", !tokenInFile, "devs: " + JSON.stringify(parsed.devs));
check("exporten loggas", calls.some(c => c.method === "POST" && String(c.body?.action) === "export-all"));

// 2. reissue-dev
calls.length = 0;
res = await post("reissue-dev", { id: "g1" });
body = await res.json();
check("reissue-dev svarar 200", res.status === 200, String(res.status));
check("reissue-dev ger en ny token", typeof body.token === "string" && body.token.length > 20, String(body.token || "").slice(0, 12) + "…");
check("reissue-dev behåller e-posten", body.email === "a@b.se");
const patch = calls.find(c => c.method === "PATCH");
check("reissue-dev patchar befintlig rad", Boolean(patch) && String(patch.url).includes("id=eq.g1"));
check("reissue-dev rensar revoked_at", patch && patch.body?.revoked_at === null);
check("reissue-dev sätter active", patch && patch.body?.active === true);

// 3. reissue-dev okänt id
res = await post("reissue-dev", { id: "finns-inte" });
check("reissue-dev på okänt id svarar 404", res.status === 404, String(res.status));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
