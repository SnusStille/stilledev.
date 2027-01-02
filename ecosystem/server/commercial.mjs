import { orderEvent, invoiceConfig } from "./orders.mjs";
// Production Checkout. No sandbox credentials or sample prices are accepted here.
import Stripe from "stripe";
import { createHash } from "node:crypto";
import { db } from "../../lib/supabase.mjs";
const home = "https://www.stilledev.se/ecosystem/";
const plans = ["Plus", "Pro"];
const apiOptions = { maxNetworkRetries: 1, timeout: 8500 };
const verifier = new Stripe(null, {
  authenticator: async () => {
    throw Error("Signature verification only");
  },
});

export function commercialConfig(env = process.env) {
  const key = env.BUDAI_LIVE_KEY?.trim(),
    secret = env.BUDAI_LIVE_WEBHOOK_SECRET?.trim();
  const portal = env.BUDAI_LIVE_PORTAL?.trim();
  if (
    env.VERCEL_ENV !== "production" ||
    !/^rk_live_[A-Za-z0-9_]+$/.test(key || "") ||
    !/^whsec_[A-Za-z0-9_]+$/.test(secret || "")
  )
    return null;
  try {
    const prices = JSON.parse(env.BUDAI_LIVE_PRICES);
    for (const tier of plans) {
      const p = prices[tier];
      if (
        !/^price_[A-Za-z0-9]+$/.test(p.id) ||
        !Number.isSafeInteger(p.sek) ||
        p.sek < 1 ||
        p.sek > 100000
      )
        return null;
    }
    if (prices.Plus.id === prices.Pro.id) return null;
    return {
      prices,
      secret,
      portal: /^bpc_[A-Za-z0-9]+$/.test(portal || "") ? portal : null,
      selling:
        env.BUDAI_LIVE_SALES === "enabled" &&
        /^bpc_[A-Za-z0-9]+$/.test(portal || "") &&
        ["no_vat", "inclusive"].includes(env.BUDAI_LIVE_TAX),
      tax: env.BUDAI_LIVE_TAX,
      api: new Stripe(key, apiOptions),
    };
  } catch {
    return null;
  }
}
function valid(price, expected) {
  return (
    price?.livemode === true &&
    price.currency === "sek" &&
    price.recurring?.interval === "month" &&
    price.recurring.interval_count === 1 &&
    price.id === expected.id &&
    price.unit_amount === expected.sek * 100
  );
}
export async function customerPortal(cfg, id) {
  if (!id || !cfg?.portal) throw Error();
  const session = await cfg.api.billingPortal.sessions.create({
    customer: id,
    configuration: cfg.portal,
    return_url: home + "?billing=portal",
  });
  if (!session.livemode || session.customer !== id || !session.url)
    throw Error();
  return session.url;
}

// Verify the production credential against both exact prices and the selected
// portal without creating any customers, sessions, invoices or subscriptions.
export async function inspectBilling(cfg) {
  if (!cfg?.portal) return "incomplete";
  const prices = await Promise.all(
    plans.map((k) => cfg.api.prices.retrieve(cfg.prices[k].id)),
  );
  if (
    prices.some(
      (p, i) =>
        !p.active ||
        !valid(p, cfg.prices[plans[i]]) ||
        (cfg.tax === "inclusive" && p.tax_behavior !== "inclusive"),
    )
  )
    return "price mismatch";
  const portal = await cfg.api.billingPortal.configurations.retrieve(
    cfg.portal,
  );
  const f = portal.features;
  if (
    !portal.livemode ||
    !portal.active ||
    portal.id !== cfg.portal ||
    !f.invoice_history?.enabled ||
    !f.payment_method_update?.enabled ||
    !f.subscription_cancel?.enabled ||
    f.subscription_cancel.mode !== "at_period_end" ||
    f.subscription_update?.enabled
  )
    return "portal mismatch";
  return "verified";
}
export async function liveCheckout(store, user, cfg, tier, now = Date.now()) {
  if (
    !cfg?.selling ||
    !cfg.portal ||
    !plans.includes(tier) ||
    !user?.email ||
    !["inclusive", "no_vat"].includes(cfg.tax)
  )
    throw Error();
  const api = cfg.api,
    expected = cfg.prices[tier];
  const price = await api.prices.retrieve(expected.id);
  if (
    !price.active ||
    !valid(price, expected) ||
    (cfg.tax === "inclusive" && price.tax_behavior !== "inclusive")
  )
    throw Error();
  let customer = store.get("customers", user.id);
  if (!customer) {
    const c = await api.customers.create(
      { email: user.email, metadata: { app: "budai", account: user.id } },
      { idempotencyKey: "budai-account-" + user.id },
    );
    if (c.livemode !== true) throw Error();
    customer = c.id;
    store.put("customers", user.id, customer);
    store.put("owners", customer, user.id);
  }
  if (
    store.get("billing", user.id)?.subscription ||
    (
      await api.subscriptions.list({ customer, status: "all", limit: 10 })
    ).data.some((s) => !["canceled", "incomplete_expired"].includes(s.status))
  )
    return customerPortal(cfg, customer);
  const existing = (
    await api.checkout.sessions.list({ customer, status: "open", limit: 1 })
  ).data[0];
  if (existing) {
    if (
      !existing.livemode ||
      existing.mode !== "subscription" ||
      existing.client_reference_id !== user.id ||
      existing.customer !== customer ||
      existing.metadata?.app !== "budai"
    ) throw Object.assign(Error("Another checkout is open."), { status: 409 });
    if (
      existing.metadata.price === price.id &&
      existing.metadata.tax === cfg.tax &&
      existing.currency === "sek" &&
      existing.amount_total === expected.sek * 100 &&
      existing.url
    ) return existing.url;
    // Back from Stripe leaves the old URL payable. Invalidate it before
    // issuing another offer, and fail closed if payment won the race.
    const closed = await api.checkout.sessions.expire(existing.id);
    if (closed.status !== "expired" || closed.id !== existing.id) throw Error();
  }
  // Share a key across concurrent tiers, but never replay the expired URL.
  const key = "budai-order-" + user.id + "-" + (existing?.id || Math.floor(now / 1800000));
  const suffix = [...createHash("sha256").update(key).digest().subarray(0, 8)]
    .map((n) => String.fromCharCode(97 + (n % 26)))
    .join("");
  const session = await api.checkout.sessions.create(
    {
      mode: "subscription",
      customer,
      client_reference_id: user.id,
      integration_identifier: "budai_" + suffix,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: {
        price: price.id,
        app: "budai",
        tax: cfg.tax,
        buyer: "consumer",
      },
      subscription_data: {
        metadata: { app: "budai", account: user.id, tax: cfg.tax },
        ...(cfg.tax === "no_vat"
          ? {
              invoice_settings: {
                footer:
                  "Försäljningen är undantagen från momsplikt på grund av låg årsomsättning.",
              },
            }
          : {}),
      },
      customer_update: { address: "auto" },
      billing_address_collection: "required",
      allow_promotion_codes: false,
      adaptive_pricing: { enabled: false },
      ...(cfg.tax === "inclusive" ? { automatic_tax: { enabled: true } } : {}),
      success_url: home + "?billing=return",
      cancel_url: home + "?billing=cancel",
    },
    { idempotencyKey: key },
  );
  if (
    !session.livemode ||
    !session.url ||
    session.customer !== customer ||
    session.client_reference_id !== user.id ||
    session.currency !== "sek" ||
    session.amount_total !== expected.sek * 100
  )
    throw Error();
  return session.url;
}
const row = async (io, area, id) => {
  const query =
    "?select=data,rev&area=eq." +
    encodeURIComponent(area) +
    "&k=eq." +
    encodeURIComponent(id) +
    "&limit=1";
  return (await io.select("stille_ecosystem", query))[0];
};
// Always fetch current Stripe state, including for retries and delayed notifications.
// Revisions prevent a stale request from overwriting a more recent cancellation.
export async function receiveLive(
  raw,
  signature,
  cfg = commercialConfig(),
  io = db,
) {
  const secret =
    cfg?.secret ||
    (process.env.VERCEL_ENV === "production" &&
      process.env.BUDAI_LIVE_WEBHOOK_SECRET?.trim());
  if (!secret) return 503;
  let event;
  try {
    event = verifier.webhooks.constructEvent(raw, signature, secret, 300);
  } catch {
    return 400;
  }
  if (!event.livemode || !event.data.object.livemode) return 400;
  if (event.type.startsWith("invoice.") && event.data.object.metadata?.stille_order) {
    return orderEvent(event.data.object, io, cfg?.orderConfig || invoiceConfig());
  }
  // Return a retryable failure if Stripe sent a real event during key rotation.
  if (!cfg) return 503;
  const { api, prices } = cfg;
  const { type, data, id } = event,
    obj = data.object;
  const risk = [
    "charge.refunded",
    "charge.dispute.created",
    "radar.early_fraud_warning.created",
  ].includes(type);
  const customer =
    risk && type !== "charge.refunded"
      ? (await api.charges.retrieve(obj.charge)).customer
      : obj.customer;
  if (!customer) return 200;
  const uid = (await row(io, "owners", customer))?.data;
  if (!uid || (await row(io, "receipts", id))) return 200;
  const [user, old, mapping] = await Promise.all(
    ["users", "billing", "customers"].map((a) => row(io, a, uid)),
  );
  if (!user || mapping?.data !== customer) return 200;
  const target = risk
    ? old?.data.subscription
    : type.startsWith("customer.subscription.")
      ? obj.id
      : [
            "invoice.paid",
            "invoice.payment_failed",
            "checkout.session.completed",
            "checkout.session.async_payment_failed",
            "checkout.session.async_payment_succeeded",
          ].includes(type)
        ? obj.parent?.subscription_details?.subscription || obj.subscription
        : null;
  const changes = [
    ["receipts", id, { uid, event: type, at: Date.now() }, null],
  ];
  if (risk)
    changes.push(["billing-review", id, { uid, type, at: Date.now() }, null]);
  if (target) {
    const sub = await api.subscriptions.retrieve(target, {
      expand: ["latest_invoice"],
    });
    if (
      sub.id !== target ||
      sub.customer !== customer ||
      !sub.livemode ||
      sub.metadata?.app !== "budai" ||
      sub.metadata.account !== uid
    )
      return 200;
    if (old?.data.subscription && old.data.subscription !== target) return 200;
    const invoice = sub.latest_invoice,
      item = sub.items.data[0],
      end = item?.current_period_end * 1000;
    const tier = plans.find((k) => valid(item?.price, prices[k]));
    const stopped = ["canceled", "incomplete_expired"].includes(sub.status);
    if (stopped && !old?.data.subscription && old?.data) return 200;
    const hold = risk || !!old?.data.hold;
    const paid =
      !hold &&
      tier &&
      sub.items.data.length === 1 &&
      item.quantity === 1 &&
      end > Date.now() &&
      sub.status === "active" &&
      invoice?.livemode === true &&
      invoice.customer === customer &&
      invoice.parent?.subscription_details?.subscription === target &&
      invoice.status === "paid" &&
      invoice.currency === "sek" &&
      invoice.amount_paid === prices[tier].sek * 100;
    changes.push([
      "billing",
      uid,
      {
        subscription: stopped ? null : target,
        hold: !stopped && hold,
        status: hold && !stopped ? "review" : sub.status === "active" && !paid ? "pending" : sub.status,
        tier: paid ? tier : "Free",
        cancels: sub.cancel_at_period_end,
        end: paid ? end : null,
        period: "month",
        amount: paid ? prices[tier].sek : 0,
      },
      old?.rev || null,
    ]);
    if (paid) {
      const receipt = {
        id: invoice.id,
        paid: invoice.amount_paid,
        at: invoice.created,
        url: invoice.hosted_invoice_url,
      };
      for (const [area, v] of [
        ["invoices:" + uid, receipt],
        [
          "sales",
          {
            source: "stripe",
            amount: invoice.amount_paid,
            at: invoice.created,
          },
        ],
      ])
        if (!(await row(io, area, invoice.id)))
          changes.push([area, invoice.id, v, null]);
    }
  }
  return (await io.insert("rpc/stille_eco_commit", {
    changes,
    sid: "",
    session_rev: null,
    actor_rev: null,
  }))
    ? 200
    : 503;
}
