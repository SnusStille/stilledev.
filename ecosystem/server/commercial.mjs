// Production Checkout. No sandbox credentials or sample prices are accepted here.
import Stripe from "stripe";
import { createHash } from "node:crypto";
import { db } from "../../lib/supabase.mjs";
const home = "https://www.stilledev.se/ecosystem/";
const plans = ["Plus", "Pro"];
export function commercialConfig(env = process.env) {
  if (
    env.VERCEL_ENV !== "production" ||
    !/^rk_live_/.test(env.BUDAI_LIVE_KEY || "") ||
    !/^whsec_/.test(env.BUDAI_LIVE_WEBHOOK_SECRET || "")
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
      secret: env.BUDAI_LIVE_WEBHOOK_SECRET,
      selling:
        env.BUDAI_LIVE_SALES === "enabled" &&
        ["no_vat", "inclusive"].includes(env.BUDAI_LIVE_TAX),
      tax: env.BUDAI_LIVE_TAX,
      api: new Stripe(env.BUDAI_LIVE_KEY, {
        maxNetworkRetries: 1,
        timeout: 8500,
      }),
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
  if (!id) throw Error();
  return (
    await cfg.api.billingPortal.sessions.create({
      customer: id,
      return_url: home,
    })
  ).url;
}
export async function liveCheckout(store, user, cfg, tier, now = Date.now()) {
  if (!cfg?.selling || !plans.includes(tier) || !user?.email) throw Error();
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
    if (existing.metadata?.price === price.id && existing.url)
      return existing.url;
    throw Object.assign(
      Error("Finish or close the previous checkout before switching plans."),
      { status: 409 },
    );
  }
  // The key covers both tiers to coalesce two simultaneous checkout attempts.
  const key = "budai-order-" + user.id + "-" + Math.floor(now / 1800000);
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
      metadata: { price: price.id, app: "budai" },
      subscription_data: { metadata: { app: "budai", account: user.id } },
      customer_update: { address: "auto" },
      billing_address_collection: "required",
      ...(cfg.tax === "inclusive" ? { automatic_tax: { enabled: true } } : {}),
      success_url: home + "?billing=return",
      cancel_url: home + "?billing=cancel",
    },
    { idempotencyKey: key },
  );
  if (!session.livemode || !session.url) throw Error();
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
  if (!cfg) return 503;
  const { api, secret, prices } = cfg;
  let event;
  try {
    event = api.webhooks.constructEvent(raw, signature, secret, 300);
  } catch {
    return 400;
  }
  if (!event.livemode || !event.data.object.livemode) return 400;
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
      invoice.status === "paid" &&
      invoice.currency === "sek" &&
      invoice.amount_paid === prices[tier].sek * 100;
    changes.push([
      "billing",
      uid,
      {
        subscription: stopped ? null : target,
        hold: !stopped && hold,
        status: hold && !stopped ? "review" : sub.status,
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
