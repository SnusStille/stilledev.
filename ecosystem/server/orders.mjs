// Commissioned work is not a subscription. Only an authenticated owner can
// choose the recipient, fix the price or issue a payable invoice.
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { db } from "../../lib/supabase.mjs";

const table = "stille_orders";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const validId = (value) => typeof value === "string" && uuid.test(value);
const phases = ["planned", "working", "review", "delivered", "cancelled"];
const statuses = [
  "draft",
  "preparing",
  "stripe_draft",
  "open",
  "paid",
  "void",
  "uncollectible",
  "deleted",
];
const iso = (n) => (n ? new Date(n * 1000).toISOString() : null);
const now = () => new Date().toISOString();
const ok = (data) => ({ status: 200, data });
function reject(message, status = 400) {
  throw Object.assign(new Error(message), { publicStatus: status });
}
function label(value, min, max) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.length > max ||
    /[\x00-\x1f]/.test(value)
  )
    reject("Check the required text fields.");
  return value.trim();
}
function integer(value, max) {
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    reject("Check quantities, amounts and payment terms.");
  return value;
}
export function normalizeOrder(input) {
  const email = label(input.customer_email, 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    reject("Enter a valid email address.");
  if (!["website", "game", "app", "support", "other"].includes(input.category))
    reject("Select an order type.");
  if (input.project_id && !validId(input.project_id))
    reject("Invalid project.");
  if (
    !Array.isArray(input.lines) ||
    !input.lines.length ||
    input.lines.length > 12
  )
    reject("Include 1–12 line items.");
  const bill_street = label(input.bill_street ?? "", 0, 120),
    bill_city = label(input.bill_city ?? "", 0, 60),
    bill_postcode = label(input.bill_postcode ?? "", 0, 6).replace(" ", "");
  if (
    (bill_street || bill_city || bill_postcode) &&
    (!bill_city || !bill_street || !/^\d{5}$/.test(bill_postcode))
  )
    reject(
      "Provide the complete Swedish address including a five-digit postcode.",
    );
  // The client sends amounts in öre. Never trust a submitted total.
  const lines = input.lines.map((l) => ({
    description: label(l?.description, 1, 92),
    quantity: integer(l.quantity, 9999),
    unit: integer(l.unit, 99999999),
  }));
  const amount = lines.reduce((sum, l) => sum + l.quantity * l.unit, 0);
  if (amount < 300 || amount > 99999999)
    reject("Total must be between 3 and 999,999.99 SEK.");
  return {
    title: label(input.title, 2, 100),
    category: input.category,
    project_id: input.project_id || null,
    customer_name: label(input.customer_name, 2, 100),
    customer_email: email,
    bill_street,
    bill_city,
    bill_postcode,
    buyer_reference: label(input.buyer_reference ?? "", 0, 40),
    lines,
    amount,
    days: integer(input.days, 90),
    note: label(input.note ?? "", 0, 400),
  };
}
export function invoiceConfig(env = process.env) {
  const live = env.VERCEL_ENV === "production";
  const key = (
    env.STUDIO_INVOICE_KEY ||
    (live ? env.BUDAI_LIVE_KEY : "") ||
    ""
  ).trim();
  const enabled = live
    ? /^rk_live_/.test(key) && !!env.BUDAI_LIVE_WEBHOOK_SECRET
    : /^rk_test_/.test(key);
  const rate = env.STUDIO_VAT_RATE?.trim();
  const tax = env.STUDIO_INVOICE_TAX || env.BUDAI_LIVE_TAX;
  const mode =
    tax === "no_vat"
      ? tax
      : tax === "inclusive" && /^txr_[A-Za-z0-9]+$/.test(rate || "")
        ? rate
        : null;
  return {
    live,
    mode,
    // If neither setting is present, owners can explicitly attest to their
    // exemption on one order. An explicit off or invalid setting stays closed.
    confirmExemption: !tax,
    api: enabled
      ? new Stripe(key, { timeout: 5500, maxNetworkRetries: 1 })
      : null,
  };
}
async function update(io, order, patch) {
  const [saved] = await io.patch(
    table,
    "?id=eq." + order.id + "&revision=eq." + order.revision,
    { ...patch, revision: randomUUID(), updated_at: now() },
  );
  if (!saved) reject("Order changed. Reload before continuing.", 409);
  return saved;
}
async function find(io, id) {
  if (!validId(id)) reject("Invalid order.");
  const [order] = await io.select(table, "?id=eq." + id + "&limit=1");
  if (!order) reject("Order not found.", 404);
  return order;
}
// Item order in Stripe is newest first. Compare every description and unit
// price, even when a Dashboard edit has left the total unchanged.
async function review(o, cfg) {
  const i = await cfg.api.invoices.retrieve(o.invoice_ref);
  validateInvoice(o, i, cfg.live);
  const lines = i.lines.has_more
    ? await cfg.api.invoices.listLineItems(i.id, { limit: 100 })
    : i.lines;
  const expected = o.lines
    .map((l) =>
      JSON.stringify([l.description, l.quantity, l.quantity * l.unit]),
    )
    .sort();
  const actual = lines.data
    .map((l) => JSON.stringify([l.description, l.quantity, l.amount]))
    .sort();
  const rates = i.default_tax_rates.map((r) => r.id);
  if (
    lines.has_more ||
    JSON.stringify(expected) !== JSON.stringify(actual) ||
    (o.tax_mode === "no_vat"
      ? rates.length !== 0 || i.total_taxes?.length
      : rates.length !== 1 || rates[0] !== o.tax_mode)
  )
    reject("Review changed invoice items and tax in Stripe.", 409);
  return i;
}
function validateInvoice(o, i, live) {
  if (
    i.livemode !== live ||
    i.customer !== o.customer_ref ||
    i.currency !== "sek" ||
    i.metadata?.stille_order !== o.id ||
    i.metadata?.attempt !== o.attempt ||
    (o.invoice_ref && i.id !== o.invoice_ref) ||
    i.collection_method !== "send_invoice" ||
    i.total !== o.amount ||
    i.amount_due !== o.amount ||
    !["draft", "open", "paid", "void", "uncollectible"].includes(i.status)
  )
    reject(
      "Stripe invoice differs from this order. Check the original in Stripe.",
      409,
    );
}
async function reconcile(io, o, i, live) {
  validateInvoice(o, i, live);
  const status = i.status === "draft" ? "stripe_draft" : i.status;
  if (
    status === "paid" &&
    (i.amount_paid !== o.amount || i.amount_remaining !== 0)
  )
    reject("Check the payment amount in Stripe.", 409);
  if (o.status === "paid" && status !== "paid")
    reject("Review the payment in Stripe.", 409);
  const patch = {
    invoice_ref: i.id,
    invoice_number: i.number || null,
    status,
    remaining: i.amount_remaining,
    invoice_url: i.hosted_invoice_url || null,
    invoice_pdf: i.invoice_pdf || null,
    due_at: iso(i.due_date),
    paid_at: iso(i.status_transitions?.paid_at),
  };
  if (Object.keys(patch).every((k) => o[k] === patch[k])) return o;
  return update(io, o, patch);
}
export async function orderEvent(obj, io, cfg) {
  if (!validId(obj.metadata.stille_order)) return 200;
  const [o] = await io.select(
    table,
    "?id=eq." + obj.metadata.stille_order + "&limit=1",
  );
  if (!o) return 200;
  if (
    o.invoice_ref !== obj.id ||
    obj.customer !== o.customer_ref ||
    obj.metadata.attempt !== o.attempt
  )
    return 200;
  // A replayed or out-of-order notification must never overwrite newer state.
  if (!cfg.api) return 503;
  const current = await review(o, cfg);
  await reconcile(io, o, current, cfg.live);
  return 200;
}

async function prepare(io, o, cfg) {
  if (!cfg.mode || !cfg.api)
    reject("Confirm VAT and configure the Stripe invoice key first.", 409);
  if (!["draft", "preparing"].includes(o.status) || o.phase === "cancelled")
    reject("This order is locked.", 409);
  if (cfg.mode !== "no_vat") {
    const rate = await cfg.api.taxRates.retrieve(cfg.mode);
    if (
      !rate.active ||
      !rate.inclusive ||
      rate.country !== "SE" ||
      rate.percentage !== 25 ||
      rate.livemode !== cfg.live
    )
      reject("Select an active Swedish 25% inclusive Stripe VAT rate.", 409);
  }
  if (o.status === "draft") {
    o = await update(io, o, {
      status: "preparing",
      attempt: randomUUID(),
      started_at: now(),
      tax_mode: cfg.mode,
    });
  }
  const api = cfg.api,
    meta = { stille_order: o.id, attempt: o.attempt };
  // Stripe keeps idempotency keys for at least 24h. Don't blindly retry a
  // lost response after that window. Keep previously persisted IDs.
  const key = (part) => ({
    idempotencyKey: "stille-" + o.attempt + "-" + part,
  });
  if (
    Date.now() - Date.parse(o.started_at) > 23 * 3600000 ||
    cfg.mode !== o.tax_mode
  )
    reject("Check the original attempt in Stripe before retrying.", 409);
  if (!o.customer_ref) {
    try {
      const c = await api.customers.create(
        {
          name: o.customer_name,
          email: o.customer_email,
          metadata: meta,
          preferred_locales: ["sv"],
          ...(o.bill_street
            ? {
                address: {
                  country: "SE",
                  line1: o.bill_street,
                  city: o.bill_city,
                  postal_code: o.bill_postcode,
                },
              }
            : {}),
        },
        key("customer"),
      );
      if (c.livemode !== cfg.live) reject("Stripe mode mismatch.", 409);
      o = await update(io, o, { customer_ref: c.id });
    } catch (e) {
      if (e.type === "StripePermissionError")
        await update(io, o, {
          status: "draft",
          attempt: null,
          started_at: null,
          tax_mode: null,
        });
      throw e;
    }
  }
  if (!o.invoice_ref) {
    let i;
    try {
      i = await api.invoices.create(
        {
          customer: o.customer_ref,
          currency: "sek",
          metadata: meta,
          auto_advance: false,
          collection_method: "send_invoice",
          days_until_due: o.days,
          ...(o.buyer_reference
            ? {
                custom_fields: [
                  { name: "Er referens", value: o.buyer_reference },
                ],
              }
            : {}),
          pending_invoice_items_behavior: "exclude",
          description: "SD-" + o.number + " · " + o.title,
          ...(o.tax_mode === "no_vat"
            ? {
                footer:
                  "Försäljningen är undantagen från momsplikt på grund av låg årsomsättning.",
              }
            : { default_tax_rates: [o.tax_mode] }),
        },
        key("invoice"),
      );
    } catch (e) {
      // Stripe refused creation. Don't leave a non-payable order locked.
      if (e.type === "StripePermissionError")
        await update(io, o, {
          status: "draft",
          customer_ref: null,
          tax_mode: null,
          started_at: null,
          attempt: null,
        });
      throw e;
    }
    if (i.livemode !== cfg.live || i.customer !== o.customer_ref)
      reject("Stripe account mismatch.", 409);
    o = await update(io, o, { invoice_ref: i.id });
  }
  for (const [index, line] of o.lines.entries()) {
    await api.invoiceItems.create(
      {
        invoice: o.invoice_ref,
        customer: o.customer_ref,
        currency: "sek",
        description: line.description,
        unit_amount_decimal: String(line.unit),
        quantity: line.quantity,
        discountable: false,
      },
      key("item-" + index),
    );
  }
  const i = await review(o, cfg);
  return reconcile(io, o, i, cfg.live);
}
async function handle(body, io, cfg) {
  if (body.action === "order-list") {
    const offset =
      Number.isSafeInteger(body.offset) && body.offset > 0 ? body.offset : 0;
    // Apply date windows before pagination. Use a single instant for both edges.
    const at = Date.now();
    const since = new Date(at).toISOString();
    const until = new Date(at + 7 * 86400000).toISOString();
    const due = body.filter === "overdue" || body.filter === "due_soon";
    const filter = due
      ? "&status=eq.open&remaining=gt.0" + (body.filter === "overdue"
          ? "&due_at=lt." + since
          : "&due_at=gte." + since + "&due_at=lt." + until)
      : statuses.includes(body.filter) ? "&status=eq." + body.filter : "";
    const orderBy = due ? "due_at.asc,number.desc" : "created_at.desc,number.desc";
    const term = typeof body.search === "string" ? body.search.trim() : "";
    if (term && !/^[\p{L}\p{N} @+.-]{1,80}$/u.test(term))
      reject("Search by name, number or email.");
    const match = /^(?:SD-)?(\d{1,15})$/i.exec(term);
    const q = encodeURIComponent(term);
    const search = match
      ? "&number=eq." + match[1]
      : term
        ? "&or=(title.ilike.*" +
          q +
          "*,customer_name.ilike.*" +
          q +
          "*,customer_email.ilike.*" +
          q +
          "*)"
        : "";
    const rows = await io.select(
      table,
      "?select=*&order=" + orderBy + "&limit=26&offset=" +
        offset +
        filter +
        search,
    );
    return ok({
      rows: rows.slice(0, 25),
      more: rows.length > 25,
      config: {
        live: cfg.live,
        connected: !!cfg.api,
        confirmExemption: !!cfg.confirmExemption,
        tax: cfg.mode === "no_vat" ? "exempt" : cfg.mode ? "inclusive" : null,
      },
    });
  }
  if (!validId(body.id)) reject("Invalid order ID.");
  if (body.action === "order-save" && !body.revision) {
    const draft = normalizeOrder(body);
    try {
      const [order] = await io.insert(table, { id: body.id, ...draft });
      return ok({ order });
    } catch (e) {
      if (e.status !== 409) throw e;
      const order = await find(io, body.id);
      if (
        Object.entries(draft).some(([k, v]) =>
          k === "lines"
            ? v.length !== order.lines.length ||
              v.some((l, n) =>
                Object.keys(l).some((f) => l[f] !== order.lines[n][f]),
              )
            : order[k] !== v,
        )
      )
        reject("That reference already exists. Reload the page.", 409);
      return ok({ order });
    }
  }
  const o = await find(io, body.id);
  if (body.revision !== o.revision)
    reject("Another window updated this order. Reload first.", 409);
  if (body.action === "order-save" && o.status === "draft")
    return ok({ order: await update(io, o, normalizeOrder(body)) });
  if (body.action === "order-phase" && phases.includes(body.phase)) {
    if (
      body.phase === "cancelled" &&
      !["draft", "void", "deleted"].includes(o.status)
    )
      reject("Resolve the invoice in Stripe before cancelling.", 409);
    return ok({ order: await update(io, o, { phase: body.phase }) });
  }
  if (
    cfg.confirmExemption &&
    !cfg.mode &&
    (body.action === "order-prepare" || body.action === "order-issue")
  ) {
    if (
      o.tax_mode === "no_vat" ||
      (o.status === "draft" && body.lowTurnoverExemption === o.number)
    ) {
      cfg = { ...cfg, mode: "no_vat" };
    }
  }
  if (body.action === "order-prepare")
    return ok({ order: await prepare(io, o, cfg) });
  if (
    !cfg.api ||
    !o.invoice_ref ||
    !["order-sync", "order-issue"].includes(body.action)
  )
    reject("This action is unavailable.", 409);
  let invoice;
  try {
    invoice = await review(o, cfg);
  } catch (e) {
    // Stripe responds with resource_missing for deleted draft invoices.
    // Confirm the original customer exists under the same key before updating.
    if (
      body.action !== "order-sync" ||
      !["preparing", "stripe_draft"].includes(o.status) ||
      e.code !== "resource_missing" ||
      e.param !== "id"
    )
      throw e;
    const c = await cfg.api.customers.retrieve(o.customer_ref);
    if (
      c.deleted ||
      c.metadata?.attempt !== o.attempt ||
      c.livemode !== cfg.live
    )
      throw e;
    return ok({
      order: await update(io, o, {
        status: "deleted",
        invoice_pdf: null,
        invoice_url: null,
      }),
    });
  }
  if (body.action === "order-issue") {
    if (
      o.status !== "stripe_draft" ||
      invoice.status !== "draft" ||
      o.tax_mode !== cfg.mode ||
      body.confirm !== o.number ||
      o.phase === "cancelled"
    )
      reject("Review the draft first.", 409);
    const customer = await cfg.api.customers.retrieve(o.customer_ref);
    if (
      customer.deleted ||
      customer.email !== o.customer_email ||
      customer.name !== o.customer_name ||
      (o.bill_street &&
        (customer.address?.country !== "SE" ||
          customer.address?.line1 !== o.bill_street ||
          customer.address?.city !== o.bill_city ||
          customer.address?.postal_code?.replace(" ", "") !== o.bill_postcode))
    )
      reject("Review changed customer details in Stripe.", 409);
    const issued = await cfg.api.invoices.finalizeInvoice(
      o.invoice_ref,
      { auto_advance: false },
      { idempotencyKey: "issue-" + o.attempt },
    );
    return ok({ order: await reconcile(io, o, issued, cfg.live) });
  }
  return ok({ order: await reconcile(io, o, invoice, cfg.live) });
}
export async function manageOrder(body, io = db, cfg = invoiceConfig()) {
  try {
    return await handle(body, io, cfg);
  } catch (e) {
    if (e.publicStatus)
      return { status: e.publicStatus, data: { error: e.message } };
    const denied = e.statusCode === 403 || e.type === "StripePermissionError";
    return {
      status: denied ? 403 : 502,
      data: {
        error: denied
          ? "The restricted Stripe key needs customer and invoice write access. Update it before retrying."
          : "No confirmation. Refresh the order and retry the same action. Check Stripe before creating another order.",
      },
    };
  }
}
