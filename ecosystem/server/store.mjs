import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { roles } from "./ai.mjs";
export function open(file) {
  const dir = new URL("../.data/", import.meta.url);
  if (!file) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file || new URL("private.sqlite", dir));
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA secure_delete=ON;PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS items (scope TEXT,key TEXT,value TEXT NOT NULL,updated INTEGER,PRIMARY KEY(scope,key));
 CREATE TABLE IF NOT EXISTS limits (id TEXT PRIMARY KEY,uses INTEGER,expires INTEGER);`);
  const read = db.prepare("SELECT value FROM items WHERE scope=? AND key=?");
  const up = db.prepare("INSERT OR REPLACE INTO items VALUES (?,?,?,?)");
  const get = (scope, k) => JSON.parse(read.get(scope, k)?.value || "null");
  const put = (scope, k, v) => {
    up.run(scope, k, JSON.stringify(v), Date.now());
    return v;
  };
  const del = (scope, k) =>
    db.prepare("DELETE FROM items WHERE scope=? AND key=?").run(scope, k);
  const rows = (scope) =>
    db
      .prepare("SELECT value FROM items WHERE scope=? ORDER BY updated DESC")
      .all(scope)
      .map((x) => JSON.parse(x.value));
  const count = (id, limit, seconds) => {
    const t = Date.now(),
      ttl = t + seconds * 1000;
    return (
      db
        .prepare(
          "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET uses=CASE WHEN expires<=? THEN 1 ELSE uses+1 END, expires=CASE WHEN expires<=? THEN ? ELSE expires END RETURNING uses",
        )
        .get(id, ttl, t, t, ttl).uses <= limit
    );
  };
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  function purge() {
    const now = Date.now();
    db.prepare("DELETE FROM limits WHERE expires<?").run(now);
    db.prepare(
      "DELETE FROM items WHERE scope IN ('sessions','reports','guests') AND json_extract(value,'$.expires') < ?",
    ).run(now);
    db.prepare(
      "DELETE FROM items WHERE (scope LIKE 'chats:g-%' OR scope LIKE 'builds:g-%') AND updated<?",
    ).run(now - 86400000);
    db.prepare(
      "DELETE FROM items WHERE scope IN ('events','inquiries','waitlist','usage') AND updated<?",
    ).run(now - 90 * 86400000);
  }
  purge();
  const sweep = setInterval(purge, 900000);
  sweep.unref();
  return {
    get,
    put,
    del,
    rows,
    transaction,
    count,
    purge,
    close: () => {
      clearInterval(sweep);
      db.close();
    },
    wipe: (scope) => db.prepare("DELETE FROM items WHERE scope=?").run(scope),
  };
}
export const plans = {
  Free: {
    price: 0,
    annual: 0,
    messages: 20,
    builds: 2,
    files: false,
    save: false,
    export: false,
    models: ["fast"],
    context: 5000,
  },
  Plus: {
    price: 149,
    annual: null,
    messages: 250,
    builds: 15,
    files: true,
    save: true,
    export: true,
    models: ["fast", "quality"],
    context: 15000,
  },
  Pro: {
    price: 399,
    annual: null,
    messages: 700,
    builds: 45,
    files: true,
    save: true,
    export: true,
    models: ["fast", "quality", "deep"],
    context: 32000,
  },
  Business: {
    price: null,
    annual: null,
    messages: 1000,
    builds: 60,
    files: true,
    save: true,
    export: true,
    models: ["fast", "quality", "deep"],
    context: 40000,
  },
};
export const defaults = {
  plans,
  models: {
    fast: {
      provider: "local",
      id: "Qwen2.5 Coder 0.5B",
      active: true,
      input: 0,
      output: 0,
    },
    quality: {
      provider: "anthropic",
      id: process.env.ANTHROPIC_MODEL || "",
      active: false,
      input: null,
      output: null,
    },
    deep: {
      provider: "anthropic",
      id: process.env.ANTHROPIC_MODEL_DEEP || "",
      active: false,
      input: null,
      output: null,
    },
  },
  fallback: null,
  betaOnly: false,
  features: {
    chat: true,
    build: true,
    scan: true,
    automate: true,
    waitlist: true,
    checkout: false,
    registration: true,
  },
  guest: { messages: 5, builds: 1 },
  prompts: roles,
  partner: {
    code: "STILLE15",
    verified: false,
    discount: null,
    commission: 10,
    from: "",
    until: "",
    incoming: "",
    incomingDiscount: null,
    hosting: false,
  },
  costSEK: 0,
  prices: { Plus: { month: "", year: "" }, Pro: { month: "", year: "" } },
};
export function checkConfig(c) {
  const num = (n, max = 1000000) =>
    Number.isSafeInteger(n) && n >= 0 && n <= max;
  const pct = (n) => n === null || num(n, 100);
  const validCode = (v) =>
    typeof v === "string" && /^[A-Z0-9_-]{0,28}$/.test(v);
  if (
    typeof c.betaOnly !== "boolean" ||
    (c.fallback !== null && !Object.hasOwn(c.models, c.fallback))
  )
    throw Error();
  if (
    !num(c.costSEK) ||
    !num(c.guest.messages) ||
    !num(c.guest.builds) ||
    Object.keys(defaults.features).some(
      (k) => typeof c.features[k] !== "boolean",
    )
  )
    throw Error();
  for (const k of Object.keys(roles))
    if (typeof c.prompts[k] !== "string" || c.prompts[k].length > 3500)
      throw Error();
  if (Object.keys(c.models).length > 12) throw Error();
  for (const [k, v] of Object.entries(c.models)) {
    if (
      !/^[a-z][a-z0-9_-]{1,22}$/.test(k) ||
      !["local", "anthropic"].includes(v.provider) ||
      typeof v.active !== "boolean" ||
      typeof v.id !== "string" ||
      v.id.length > 120 ||
      [v.input, v.output].some(
        (n) => n !== null && (!Number.isFinite(n) || n < 0),
      )
    )
      throw Error();
  }
  for (const k of Object.keys(plans)) {
    const v = c.plans[k];
    if (
      !Array.isArray(v.models) ||
      !v.models.length ||
      !num(v.messages) ||
      !num(v.builds) ||
      !num(v.context, 64000) ||
      v.context < 4000 ||
      !v.models.every((m) => Object.hasOwn(c.models, m)) ||
      ["files", "save", "export"].some((x) => typeof v[x] !== "boolean") ||
      [v.price, v.annual].some((n) => n !== null && !num(n))
    )
      throw Error();
  }

  const p = c.partner;
  if (
    c.plans.Free.price !== 0 ||
    !num(p.commission, 100) ||
    !pct(p.discount) ||
    !pct(p.incomingDiscount) ||
    !validCode(p.code) ||
    !validCode(p.incoming) ||
    typeof p.verified !== "boolean" ||
    typeof p.hosting !== "boolean" ||
    [p.from, p.until].some((t) => t && !Number.isFinite(Date.parse(t))) ||
    (p.verified && (!p.code || p.discount === null))
  )
    throw Error();
  for (const tier of ["Plus", "Pro"])
    for (const period of ["month", "year"])
      if (!/^(price_[A-Za-z0-9]+)?$/.test(c.prices[tier][period]))
        throw Error();
  return c;
}
export function published(p) {
  const now = Date.now();
  return {
    commission: p.commission,
    hosting: p.hosting,
    code:
      p.verified &&
      (!p.from || Date.parse(p.from) <= now) &&
      (!p.until || Date.parse(p.until) > now)
        ? p.code
        : null,
    discount: p.verified ? p.discount : null,
  };
}
export function partnerEntry(p, b, previous) {
  if (
    !["exchange", "referral"].includes(b.kind) ||
    ![
      "pending",
      "confirmed",
      "settled",
      "refunded",
      "cancelled",
      "active",
      "expired",
    ].includes(b.status)
  )
    throw Error();
  if (
    !Number.isSafeInteger(b.eligible) ||
    b.eligible < 0 ||
    !Number.isSafeInteger(b.refund) ||
    b.refund < 0 ||
    b.refund > b.eligible ||
    typeof b.reference !== "string" ||
    !/^[\w.-]{3,80}$/.test(b.reference)
  )
    throw Error();
  const free = b.kind === "exchange";
  if (previous && previous.kind !== b.kind) throw Error();
  if (
    (free && ["settled", "refunded"].includes(b.status)) ||
    (!free && ["active", "expired"].includes(b.status))
  )
    throw Error();
  if (
    free &&
    b.status === "active" &&
    (!b.eligibleCustomer ||
      !b.accepted ||
      !b.expiry ||
      !Number.isFinite(Date.parse(b.expiry)))
  )
    throw Error();
  const rate = free ? 0 : (previous?.rate ?? p.commission);
  return {
    id: previous?.id || randomUUID(),
    source: "manual",
    kind: b.kind,
    reference: b.reference,
    eligible: b.eligible,
    refund: b.refund,
    rate,
    status: b.status,
    direction: b.direction === "in" ? "in" : "out",
    expiry: free ? b.expiry : null,
    accepted: !!b.accepted,
    eligibleCustomer: !!b.eligibleCustomer,
    amount: ["cancelled", "refunded"].includes(b.status)
      ? 0
      : Math.round(((b.eligible - b.refund) * rate) / 100),
    at: new Date().toISOString(),
  };
}
