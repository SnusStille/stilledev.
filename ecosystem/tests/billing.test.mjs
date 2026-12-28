import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import {
  testLinks,
  startTest,
  receiveTest,
  testAccount,
} from "../server/sandbox.mjs";
import {
  commercialConfig,
  customerPortal,
  inspectBilling,
  liveCheckout,
  receiveLive,
} from "../server/commercial.mjs";
import { run } from "../server/hosted.mjs";

const secret = "whsec_" + randomBytes(24).toString("hex");
const env = {
  STRIPE_WEBHOOK_SECRET: secret,
  BUDAI_TEST_LINKS: JSON.stringify(
    Object.fromEntries(
      ["Plus", "Pro"].map((t) => [
        t,
        {
          id: "plink_" + t,
          url: "https://buy.stripe.com/test_" + t,
          price: "price_" + t,
        },
      ]),
    ),
  ),
};
const now = Math.floor(Date.now() / 1000);
const prices = {
  Plus: { id: "price_Plus", sek: 110 },
  Pro: { id: "price_Pro", sek: 320 },
};
const price = (tier, amount, live) => ({
  id: "price_" + tier,
  unit_amount: amount,
  currency: "sek",
  active: true,
  livemode: live,
  recurring: { interval: "month", interval_count: 1 },
});
const cust = "cus_owned",
  uid = "u-1",
  sub = "sub_001",
  invoice = "in_001";
const client = new Stripe(null, {
  authenticator: async () => {
    throw Error("No external calls");
  },
});
function memory() {
  const rows = new Map();
  function put(area, id, data) {
    rows.set(area + "/" + id, { area, k: id, data, rev: "rev" });
  }
  return {
    put,
    get: (area, id) => rows.get(area + "/" + id)?.data,
    upsert(_, v) {
      put(v.area, v.k, v.data);
    },
    select(_, query) {
      const params = new URLSearchParams(query),
        area = params.get("area").slice(3),
        id = params.get("k")?.slice(3);
      return [...rows.values()].filter(
        (v) => v.area === area && (!id || v.k === id),
      );
    },
    insert(_, v) {
      for (const [a, k, x] of v.changes) put(a, k, x);
      return true;
    },
  };
}
function signed(id, type, obj, live = false) {
  const payload = JSON.stringify({
    id: "evt_" + id,
    created: now,
    type,
    livemode: live,
    data: { object: { livemode: live, customer: cust, ...obj } },
  });
  return [
    Buffer.from(payload),
    client.webhooks.generateTestHeaderString({ payload, secret }),
  ];
}
test("Hosted test checkout needs an issued reference, the right link, a signed paid invoice and an active plan", async () => {
  for (const [tier, amount] of [
    ["Plus", 14900],
    ["Pro", 39900],
  ]) {
    const io = memory(),
      links = testLinks(env);
    const url = new URL(startTest(io, uid, tier, links));
    const order = {
      client_reference_id: url.searchParams.get("client_reference_id"),
      created: now,
      subscription: sub,
      mode: "subscription",
      payment_link: links[tier].id,
      currency: "sek",
      amount_total: amount,
      payment_status: "paid",
    };
    const active = {
      id: sub,
      status: "active",
      metadata: { app: "budai-owner-test", plan: tier },
      items: {
        data: [
          {
            price: price(tier, amount, false),
            quantity: 1,
            current_period_end: now + 3000,
          },
        ],
      },
      latest_invoice: invoice,
    };
    const paid = {
      id: invoice,
      currency: "sek",
      amount_paid: amount,
      status: "paid",
      parent: {
        subscription_details: { subscription: sub, metadata: active.metadata },
      },
    };
    const send = (...args) => receiveTest(...signed(...args), env, io);
    assert.equal(await send("paid", "invoice.paid", paid), 200);
    await send("act", "customer.subscription.created", active);
    await send("bad", "checkout.session.completed", {
      ...order,
      payment_link: "plink_No",
    });
    assert.equal(await testAccount(uid, io), null);
    assert.equal(
      await send("live", "checkout.session.completed", order, true),
      400,
    );
    const [raw, sig] = signed("ok", "checkout.session.completed", order);
    assert.equal(
      await receiveTest(Buffer.concat([raw, Buffer.from(" ")]), sig, env, io),
      400,
    );
    await receiveTest(raw, sig, env, io);
    await receiveTest(raw, sig, env, io);
    assert.equal((await testAccount(uid, io)).status, "active");
    assert.equal((await testAccount(uid, io)).tier, tier);
    assert.equal(await testAccount("other", io), null);
    await send("ref", "charge.refunded", { amount_refunded: amount });
    assert.equal((await testAccount(uid, io)).status, "refunded");
    await send("end", "customer.subscription.deleted", {
      ...active,
      status: "canceled",
    });
    await send("replay", "customer.subscription.updated", active);
    assert.equal((await testAccount(uid, io)).status, "canceled");
  }
});
test("Invalid requests never cross webhook environments", async () => {
  assert.equal(commercialConfig(env), null);
  assert.equal(
    testLinks({
      ...env,
      BUDAI_TEST_LINKS: env.BUDAI_TEST_LINKS.replace("test_", ""),
    }),
    null,
  );
  const req = () =>
    new Request("https://www.stilledev.se/api/conversation?eco=webhook", {
      method: "POST",
      body: "{}",
    });
  assert.equal((await run(req(), null, "webhook")).status, 400);
  assert.equal((await run(req(), null, "stripe-live")).status, 400);
  assert.equal((await run(req(), null, "checkout")).status, 403);
});
test("Production path uses validated monthly prices and a single customer, never a browser return as proof", async () => {
  const io = memory(),
    p = price("Plus", 11000, true);
  let issued;
  const api = {
    webhooks: client.webhooks,
    prices: { retrieve: async () => p },
    customers: { create: async () => ({ id: cust, livemode: true }) },
    checkout: {
      sessions: {
        list: async () => ({ data: [] }),
        create: async (v) => {
          issued = v;
          return {
            url: "https://example.test/",
            livemode: true,
            customer: cust,
            client_reference_id: uid,
            currency: "sek",
            amount_total: 11000,
          };
        },
      },
    },
    subscriptions: {
      list: async () => ({ data: [] }),
      retrieve: async () => ({
        id: sub,
        customer: cust,
        livemode: true,
        status: "active",
        metadata: { app: "budai", account: uid },
        items: {
          data: [{ price: p, quantity: 1, current_period_end: now + 3000 }],
        },
        latest_invoice: {
          id: invoice,
          parent: { subscription_details: { subscription: sub } },
          status: "paid",
          customer: cust,
          currency: "sek",
          amount_paid: 11000,
          livemode: true,
          created: now,
        },
      }),
    },
  };
  const cfg = {
      prices,
      api,
      selling: true,
      secret,
      tax: "no_vat",
      portal: "bpc_test",
    },
    u = { id: uid, email: "account@example.invalid" };
  io.put("users", uid, u);
  await assert.rejects(() => liveCheckout(io, u, cfg, "Pro"));
  await assert.rejects(() =>
    liveCheckout(io, u, { ...cfg, selling: false }, "Plus"),
  );
  await liveCheckout(io, u, cfg, "Plus");
  const open = {
    ...issued, id: "cs_previous", livemode: true, currency: "sek",
    amount_total: 11000, url: "https://example.test/previous",
  };
  api.checkout.sessions.list = async () => ({ data: [open] });
  assert.equal(await liveCheckout(io, u, cfg, "Plus"), open.url);
  open.metadata = { ...open.metadata, price: prices.Pro.id };
  let expired;
  api.checkout.sessions.expire = async id => {
    expired = id;
    return { id, status: "expired" };
  };
  assert.equal(await liveCheckout(io, u, cfg, "Plus"), "https://example.test/");
  assert.equal(expired, open.id);
  open.client_reference_id = "another-user";
  expired = null;
  await assert.rejects(() => liveCheckout(io, u, cfg, "Plus"), { status: 409 });
  assert.equal(expired, null);
  assert.equal(issued.mode, "subscription");
  assert.equal(issued.customer, cust);
  assert.match(issued.subscription_data.invoice_settings.footer, /undantagen/);
  assert.equal(issued.automatic_tax, undefined);
  assert.equal(issued.metadata.buyer, "consumer");
  assert.equal(issued.allow_promotion_codes, false);
  await assert.rejects(() =>
    liveCheckout(io, u, { ...cfg, tax: "inclusive" }, "Plus"),
  );
  await assert.rejects(() =>
    liveCheckout(io, u, { ...cfg, portal: null }, "Plus"),
  );
  assert.equal(issued.line_items[0].price, p.id);
  assert.equal(io.get("billing", uid), undefined);
  const send = (...args) => receiveLive(...signed(...args), cfg, io);
  assert.equal(await send("test", "invoice.paid", { subscription: sub }), 400);
  assert.equal(
    await send("live", "invoice.paid", { subscription: sub }, true),
    200,
  );
  assert.equal(io.get("billing", uid).tier, "Plus");
  const original = api.subscriptions.retrieve;
  api.subscriptions.retrieve = async () => {
    const current = await original();
    current.latest_invoice.parent.subscription_details.subscription = "sub_other";
    return current;
  };
  await send("unrelated", "invoice.paid", { subscription: sub }, true);
  assert.equal(io.get("billing", uid).tier, "Free");
  assert.equal(io.get("billing", uid).status, "pending");
  api.subscriptions.retrieve = original;
  await send("recovered", "invoice.paid", { subscription: sub }, true);
  assert.equal(io.get("billing", uid).tier, "Plus");
  assert.equal(
    await send("risk", "charge.refunded", { amount_refunded: 11000 }, true),
    200,
  );
  assert.equal(io.get("billing", uid).tier, "Free");
  await send("again", "invoice.paid", { subscription: sub }, true);
  assert.equal(io.get("billing", uid).status, "review");
});

test("A restricted production key and a webhook alone cannot enable sales", () => {
  const params = {
    VERCEL_ENV: "production",
    BUDAI_LIVE_PRICES: JSON.stringify(prices),
    BUDAI_LIVE_KEY: ["rk", "live", randomBytes(24).toString("hex")].join("_"),
    BUDAI_LIVE_WEBHOOK_SECRET: secret,
    BUDAI_LIVE_PORTAL: "bpc_12345",
  };
  assert.equal(commercialConfig(params).selling, false);
  assert.equal(commercialConfig({ ...params, VERCEL_ENV: "preview" }), null);
  assert.equal(
    commercialConfig({ ...params, BUDAI_LIVE_SALES: "enabled" }).selling,
    false,
  );
  const ready = {
    ...params,
    BUDAI_LIVE_SALES: "enabled",
    BUDAI_LIVE_TAX: "no_vat",
  };
  assert.equal(commercialConfig(ready).selling, true);
  assert.equal(
    commercialConfig({ ...ready, BUDAI_LIVE_PORTAL: "" }).selling,
    false,
  );
  assert.equal(
    commercialConfig({ ...ready, BUDAI_LIVE_KEY: "sk_test_mock" }),
    null,
  );
  assert.equal(
    commercialConfig({ ...ready, BUDAI_LIVE_TAX: "unknown" }).selling,
    false,
  );
});
test("Billing checks read both prices and bind portal sessions to the right customer and policy", async () => {
  const portal = "bpc_example";
  const settings = {
    id: portal,
    active: true,
    livemode: true,
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      subscription_update: { enabled: false },
    },
  };
  const cfg = {
    prices,
    portal,
    tax: "no_vat",
    api: {
      prices: {
        retrieve: async (id) => {
          const tier = id.split("_")[1];
          return price(tier, prices[tier].sek * 100, true);
        },
      },
      billingPortal: {
        configurations: { retrieve: async () => settings },
        sessions: {
          create: async (input) => {
            assert.equal(input.configuration, portal);
            assert.equal(input.customer, cust);
            assert.equal(
              input.return_url,
              "https://www.stilledev.se/ecosystem/?billing=portal",
            );
            return {
              customer: cust,
              url: "https://example.invalid/portal",
              livemode: true,
            };
          },
        },
      },
    },
  };
  assert.equal(await inspectBilling(cfg), "verified");
  assert.equal(
    await customerPortal(cfg, cust),
    "https://example.invalid/portal",
  );
  settings.features.subscription_cancel.mode = "immediately";
  assert.equal(await inspectBilling(cfg), "portal mismatch");
  cfg.api.prices.retrieve = async () => price("Plus", 11000, false);
  assert.equal(await inspectBilling(cfg), "price mismatch");
  cfg.api.billingPortal.sessions.create = async () => ({
    customer: "cus_other",
    livemode: true,
    url: "https://example.invalid/",
  });
  await assert.rejects(() => customerPortal(cfg, cust));
});
