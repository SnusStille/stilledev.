import Stripe from "stripe";
export function stripe() {
  const token = process.env.STRIPE_SECRET_KEY || "";
  if (
    !/^(sk|rk)_test_/.test(token) ||
    !process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
  )
    return null;
  return new Stripe(token, { maxNetworkRetries: 1, timeout: 10000 });
}
export function tierOf(sub, c) {
  if (
    sub.livemode !== false ||
    sub.status !== "active" ||
    sub.items.data.length !== 1
  )
    return null;
  const { price, quantity, current_period_end: end } = sub.items.data[0];
  if (
    quantity !== 1 ||
    price.currency !== "sek" ||
    !end ||
    end * 1000 <= Date.now()
  )
    return null;
  const period = price.recurring?.interval;
  if (
    !["month", "year"].includes(period) ||
    price.recurring.interval_count !== 1
  )
    return null;
  for (const tier of ["Plus", "Pro"]) {
    const amount = c.plans[tier][period === "year" ? "annual" : "price"];
    if (
      amount > 0 &&
      price.id === c.prices[tier][period] &&
      price.unit_amount === amount * 100
    )
      return { tier, period, end: end * 1000, amount };
  }
  return null;
}
export async function checkout(
  store,
  user,
  c,
  tier,
  period,
  base,
  ref,
  api = stripe(),
) {
  if (
    !api ||
    !c.features.checkout ||
    !user.email ||
    !["Plus", "Pro"].includes(tier) ||
    !["month", "year"].includes(period)
  )
    throw Error();
  const amount = c.plans[tier][period === "year" ? "annual" : "price"];
  const id = c.prices[tier][period];
  if (!id || !amount) throw Error();
  const price = await api.prices.retrieve(id);
  if (
    !price.active ||
    price.livemode !== false ||
    price.currency !== "sek" ||
    price.unit_amount !== amount * 100 ||
    price.recurring?.interval !== period ||
    price.recurring?.interval_count !== 1
  )
    throw Error();
  let customer = store.get("customers", user.id);
  if (!customer) {
    const created = await api.customers.create(
      { email: user.email, metadata: { account: user.id } },
      { idempotencyKey: "customer-" + user.id },
    );
    customer = created.id;
    store.put("customers", user.id, customer);
    store.put("owners", customer, user.id);
  }
  if (store.get("billing", user.id)?.subscription)
    return portal(store, user, base, api);
  const incoming = c.partner.incoming;
  const attribution =
    incoming &&
    ref === incoming &&
    (!c.partner.from || Date.parse(c.partner.from) <= Date.now()) &&
    (!c.partner.until || Date.parse(c.partner.until) > Date.now())
      ? incoming
      : "";
  const session = await api.checkout.sessions.create(
    {
      mode: "subscription",
      customer,
      line_items: [{ price: id, quantity: 1 }],
      allow_promotion_codes: true,
      client_reference_id: user.id,
      subscription_data: { metadata: { account: user.id, attribution } },
      success_url: base + "?billing=return",
      cancel_url: base + "?billing=cancel",
    },
    {
      idempotencyKey:
        "checkout-" +
        user.id +
        "-" +
        id +
        "-" +
        attribution +
        "-" +
        Math.floor(Date.now() / 1800000),
    },
  );
  return session.url;
}
export async function portal(store, user, base, api = stripe()) {
  const customer = store.get("customers", user.id);
  if (!api || !customer) throw Error();
  return (
    await api.billingPortal.sessions.create({ customer, return_url: base })
  ).url;
}
export function verifyEvent(api, raw, signature, secret) {
  const event = api.webhooks.constructEvent(raw, signature, secret, 300);
  if (event.livemode !== false || !secret.startsWith("whsec_")) throw Error();
  return event;
}
// Fetch current Stripe state even for delayed or out-of-order notifications.
export async function reconcile(store, event, c, api) {
  if (event.livemode !== false) throw Error();
  if (store.get("receipts", event.id)) return;
  const obj = event.data.object,
    uid = store.get("owners", obj.customer || "");
  if (!uid || !store.get("users", uid)) return;
  const invoice = ["invoice.paid", "invoice.payment_failed"].includes(
    event.type,
  );
  const subscription = invoice
    ? obj.parent?.subscription_details?.subscription || obj.subscription
    : event.type.startsWith("customer.subscription.")
      ? obj.id
      : ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed"].includes(event.type)
        ? obj.subscription
        : null;
  if (!subscription) return;
  const sub = await api.subscriptions.retrieve(subscription, {
    expand: ["latest_invoice"],
  });
  if (
    sub.customer !== obj.customer ||
    sub.metadata.account !== uid ||
    sub.livemode !== false
  )
    throw Error();
  const current = sub.latest_invoice;
  const paid = current?.status === "paid";
  const active = paid ? tierOf(sub, c) : null;
  store.transaction(() => {
    if (store.get("receipts", event.id)) return;
    const old = store.get("billing", uid);
    if (old?.subscription && old.subscription !== sub.id && !active) return;
    const cancelled = ["canceled", "incomplete_expired"].includes(sub.status);
    store.put("billing", uid, {
      subscription: cancelled ? null : sub.id,
      status: sub.status,
      cancels: sub.cancel_at_period_end,
      tier: "Free",
      ...active,
    });
    store.put("receipts", event.id, { uid, at: Date.now(), event: event.type });
    if (paid && current.id && active) {
      store.put("invoices:" + uid, current.id, {
        id: current.id,
        paid: current.amount_paid,
        url: current.hosted_invoice_url,
        at: current.created,
      });
      store.put("sales", current.id, {
        source: "stripe-test",
        amount: current.amount_paid,
        attribution: sub.metadata.attribution || null,
        at: current.created,
      });
    }
  });
}
