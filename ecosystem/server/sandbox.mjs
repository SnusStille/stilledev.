// Hosted owner-only Stripe sandbox. Neither keys nor buyer details enter client state.
// The public workspace never reads these records, including after leaving Devmode.
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { verifyEvent } from "./payments.mjs";
import { db } from "../../lib/supabase.mjs";

const amounts = { Plus: 14900, Pro: 39900 };
const validator = new Stripe(null, {
  authenticator: async () => {
    throw Error("Webhook verification only");
  },
});
export function testLinks(env = process.env) {
  if (!env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")) return null;
  try {
    const links = JSON.parse(env.BUDAI_TEST_LINKS);
    for (const tier of Object.keys(amounts)) {
      const p = links[tier];
      if (
        !/^plink_[a-zA-Z0-9]+$/.test(p.id) ||
        !/^price_[a-zA-Z0-9]+$/.test(p.price) ||
        !/^https:\/\/buy\.stripe\.com\/test_[a-zA-Z0-9]+$/.test(p.url)
      )
        return null;
    }
    return links;
  } catch {
    return null;
  }
}

export function startTest(store, uid, tier, links) {
  if (!Object.hasOwn(amounts, tier)) throw Error();
  const id = randomUUID();
  store.put("sandbox-order", id, { uid, tier, at: Date.now() });
  return links[tier].url + "?client_reference_id=" + id;
}
const read = (io, area, query) =>
  io.select(
    "stille_ecosystem",
    "?select=data&area=eq." + encodeURIComponent(area) + "&" + query,
  );
const identifier = (s, prefix) =>
  typeof s === "string" &&
  s.startsWith(prefix) &&
  /^[A-Za-z0-9_]{5,100}$/.test(s);

// Events may arrive before checkout completes or after cancellation. Store minimal
// immutable observations and reduce them by Stripe time, not delivery time.
export async function receiveTest(raw, signature, env = process.env, io = db) {
  const links = testLinks(env);
  if (!links) return 503;
  let event;
  try {
    event = verifyEvent(validator, raw, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return 400;
  }
  const { id, type, created, data } = event,
    obj = data.object;
  if (
    !identifier(id, "evt_") ||
    !Number.isSafeInteger(created) ||
    obj.livemode !== false
  )
    return 400;
  const save = (area, record) =>
    io.upsert(
      "stille_ecosystem",
      { area, k: id, data: { ...record, created, type } },
      { onConflict: "area,k" },
    );
  if (
    ["charge.dispute.created", "radar.early_fraud_warning.created"].includes(
      type,
    )
  ) {
    if (identifier(obj.charge, "ch_"))
      await save("sandbox-review", { charge: obj.charge });
    return 200;
  }
  const customer = obj.customer;
  if (!identifier(customer, "cus_")) return 200;
  if (type.startsWith("checkout.session.")) {
    const ref = obj.client_reference_id;
    if (
      !/^[a-f0-9-]{36}$/.test(ref) ||
      obj.mode !== "subscription" ||
      !identifier(obj.subscription, "sub_")
    )
      return 200;
    const [order] = await read(io, "sandbox-order", "k=eq." + ref + "&limit=1");
    if (!order) return 200;
    const { tier, uid, at } = order.data;
    if (
      links[tier]?.id !== obj.payment_link ||
      obj.currency !== "sek" ||
      amounts[tier] !== obj.amount_total ||
      !Number.isSafeInteger(obj.created) ||
      Math.abs(obj.created * 1000 - at) > 86400000
    )
      return 200;
    const paid =
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
      ].includes(type) && obj.payment_status === "paid";
    await save("sandbox-checkout:" + uid, {
      tier,
      sub: obj.subscription,
      customer,
      paid,
      started: obj.created,
    });
  } else if (type.startsWith("customer.subscription.")) {
    if (obj.metadata?.app !== "budai-owner-test" || !identifier(obj.id, "sub_"))
      return 200;
    const item = obj.items?.data?.[0],
      price = item?.price;
    const tier = obj.metadata.plan;
    const valid =
      Object.hasOwn(amounts, tier) &&
      links[tier].price === price?.id &&
      item.quantity === 1 &&
      obj.items.data.length === 1 &&
      price.currency === "sek" &&
      price.unit_amount === amounts[tier] &&
      price.recurring?.interval === "month" &&
      price.recurring.interval_count === 1;
    await save("sandbox-sub:" + obj.id, {
      customer,
      tier: valid ? tier : null,
      status: obj.status,
      cancels: !!obj.cancel_at_period_end,
      invoice: obj.latest_invoice,
      end: item?.current_period_end || 0,
    });
  } else if (type === "invoice.paid" || type === "invoice.payment_failed") {
    const details =
      obj.parent?.subscription_details || obj.subscription_details;
    const sub = details?.subscription || obj.subscription;
    if (
      !identifier(sub, "sub_") ||
      details?.metadata?.app !== "budai-owner-test" ||
      obj.currency !== "sek"
    )
      return 200;
    await save("sandbox-sub:" + sub, {
      customer,
      invoice: obj.id,
      paid: obj.status === "paid" ? obj.amount_paid : 0,
    });
  } else if (type === "charge.refunded" && obj.amount_refunded > 0) {
    await save("sandbox-refund:" + customer, { amount: obj.amount_refunded });
  }
  return 200;
}

export function testStatus(
  order,
  events,
  refunds = [],
  now = Date.now() / 1000,
) {
  if (!order) return null;
  const { tier, sub, customer } = order;
  const result = { tier, sub, status: "pending" };
  const facts = events
    .filter((x) => x.customer === customer)
    .sort((a, b) => b.created - a.created);
  const lifecycle = facts.filter((x) =>
    x.type.startsWith("customer.subscription."),
  );
  const current = lifecycle[0];
  if (
    lifecycle.some(
      (x) =>
        x.type === "customer.subscription.deleted" || x.status === "canceled",
    )
  )
    result.status = "canceled";
  else if (refunds.length) result.status = "refunded";
  else if (
    order.type === "checkout.session.async_payment_failed" ||
    ["past_due", "unpaid", "incomplete_expired", "paused"].includes(
      current?.status,
    )
  )
    result.status = "failed";
  else if (
    current?.status === "active" &&
    current.tier === tier &&
    order.paid &&
    current.end > now &&
    facts.some(
      (x) =>
        x.type === "invoice.paid" &&
        x.invoice === current.invoice &&
        x.paid === amounts[tier],
    )
  ) {
    result.status = "active";
    result.end = current.end * 1000;
    result.cancels = current.cancels;
  } else if (current?.end <= now) result.status = "expired";
  return result;
}

export async function testAccount(uid, io = db) {
  const history = await read(
    io,
    "sandbox-checkout:" + uid,
    "order=touched.desc&limit=12",
  );
  const order = history
    .map((x) => x.data)
    .sort(
      (a, b) =>
        b.started - a.started ||
        b.created - a.created ||
        Number(b.paid) - Number(a.paid),
    )[0];
  if (!order) return null;
  const [facts, refunds] = await Promise.all(
    ["sandbox-sub:" + order.sub, "sandbox-refund:" + order.customer].map(
      (area) => read(io, area, "order=touched.desc&limit=90"),
    ),
  );
  return testStatus(
    order,
    facts.map((x) => x.data),
    refunds,
  );
}
