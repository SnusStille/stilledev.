import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import Stripe from "stripe";
import {
  open,
  defaults,
  checkConfig,
  published,
  partnerEntry,
} from "../server/store.mjs";
import {
  tierOf,
  reconcile,
  verifyEvent,
  checkout,
  stripe,
} from "../server/payments.mjs";
import { inspect, publicIP, urlOf } from "../server/scan.mjs";
import { createApp } from "../server/app.mjs";
import { renderSite } from "../server/ai.mjs";
const config = structuredClone(defaults);
config.features.checkout = true;
config.prices.Plus.month = "price_149";
const price = {
  active: true,
  livemode: false,
  id: "price_149",
  unit_amount: 14900,
  currency: "sek",
  recurring: { interval: "month", interval_count: 1 },
};
const subscription = {
  id: "sub_A",
  customer: "cus_A",
  metadata: { account: "A" },
  livemode: false,
  status: "active",
  latest_invoice: {
    id: "in_A",
    status: "paid",
    amount_paid: 14900,
    created: 123,
  },
  items: {
    data: [
      {
        price,
        quantity: 1,
        current_period_end: Math.floor(Date.now() / 1000) + 86400,
      },
    ],
  },
};
const event = {
  id: "evt_1",
  type: "invoice.paid",
  livemode: false,
  data: { object: { customer: "cus_A", subscription: "sub_A" } },
};
test("Only verified test events with a current paid invoice and matching product grant access", async () => {
  const store = open(":memory:"),
    api = new Stripe("sk_test_example");
  const secret = "whsec_local_test";
  const raw = JSON.stringify(event);
  const sig = api.webhooks.generateTestHeaderString({ payload: raw, secret });
  assert.throws(() => verifyEvent(api, raw + " ", sig, secret));
  assert.throws(() =>
    verifyEvent(
      api,
      raw,
      api.webhooks.generateTestHeaderString({
        payload: raw,
        secret,
        timestamp: 123,
      }),
      secret,
    ),
  );
  const verified = verifyEvent(api, raw, sig, secret);
  assert.equal(tierOf({ ...subscription, livemode: true }, config), null);
  const user = { id: "A", email: "guest@example.com" };
  store.put("users", "A", user);
  const fake = {
    prices: { retrieve: async () => price },
    customers: { create: async () => ({ id: "cus_A" }) },
    checkout: {
      sessions: {
        create: async (details) => {
          assert.equal(details.line_items[0].price, price.id);
          return { url: "https://example.test/checkout" };
        },
      },
    },
    subscriptions: { retrieve: async () => subscription },
  };
  await checkout(
    store,
    user,
    config,
    "Plus",
    "month",
    "https://example.test/",
    "",
    fake,
  );
  assert.equal(store.get("billing", "A"), null);
  await reconcile(store, verified, config, fake);
  assert.equal(store.get("billing", "A").tier, "Plus");
  await reconcile(store, verified, config, fake);
  assert.equal(store.rows("sales").length, 1);
  await reconcile(
    store,
    { ...event, id: "evt_2", type: "invoice.payment_failed" },
    config,
    {
      subscriptions: {
        retrieve: async () => ({ ...subscription, status: "past_due" }),
      },
    },
  );
  assert.equal(store.get("billing", "A").tier, "Free");
  await reconcile(
    store,
    {
      ...event,
      id: "evt_3",
      type: "customer.subscription.deleted",
      data: { object: subscription },
    },
    config,
    {
      subscriptions: {
        retrieve: async () => ({ ...subscription, status: "canceled" }),
      },
    },
  );
  assert.equal(store.get("billing", "A").subscription, null);
  assert.equal(stripe(), null);
  store.close();
});
test("Commission cannot leak into exchanged hosting or unverified campaigns", () => {
  const p = config.partner;
  assert.equal(published(p).code, null);
  const record = {
    kind: "referral",
    status: "pending",
    eligible: 12000,
    refund: 2000,
    reference: "client-42",
  };
  assert.equal(partnerEntry(p, record).amount, 1000);
  assert.equal(partnerEntry(p, { ...record, status: "cancelled" }).amount, 0);
  const free = { ...record, kind: "exchange" };
  assert.equal(partnerEntry(p, free).amount, 0);
  assert.throws(() => partnerEntry(p, { ...free, status: "active" }));
  assert.throws(() => partnerEntry(p, record, partnerEntry(p, free)));
  assert.throws(() =>
    checkConfig({ ...config, partner: { ...p, verified: true } }),
  );
  assert.equal(
    published({ ...p, verified: true, discount: 4, until: "2020-04-04" }).code,
    null,
  );
  assert.equal(published({ ...p, verified: true, discount: 4 }).discount, 4);
  checkConfig(config);
});
test("Only public HTTP(S) documents can be analysed. Query data is discarded.", () => {
  for (const bad of [
    "127.0.0.1",
    "0x7f000001",
    "http://[::1]/",
    "file:///etc/hosts",
    "https://a.com:9999",
    "https://user:pass@google.com",
    "http://localhost",
    "https://host.local",
    "https://127.1",
  ])
    assert.throws(() => urlOf(bad));
  for (const address of [
    "127.0.0.1",
    "192.168.3.2",
    "10.1.1.3",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
    "::ffff:127.0.0.1",
    "100.64.1.2",
    "fc00::1",
    "fe80::a",
    "192.0.2.1",
    "168.63.129.16",
  ])
    assert.equal(publicIP(address), false, address);
  assert.equal(publicIP("1.1.1.1"), true);
  assert.equal(
    urlOf("https://stilledev.se/?key=xx#x").href,
    "https://stilledev.se/",
  );
  const r = inspect({
    url: "https://example.com/",
    html: '<html lang=en><head><title>Test</title></head><body><h1>T</h1><img><a href="/news">n</a><a href="https://elsewhere.com/">o</a><a href="/logout">out</a></body></html>',
    headers: new Headers(),
    time: 12,
    latency: 10,
    bytes: 500,
  });
  assert.deepEqual(r.links, ["https://example.com/news"]);
  assert.equal(
    r.checks.find((c) => c.name === "Image alternatives").good,
    false,
  );
  assert.equal(r.checks.find((c) => c.name === "Main heading").good, true);
  assert.equal(r.lighthouse, undefined);
});
test("Site renderer rejects incomplete output and escapes untrusted HTML", () => {
  assert.throws(() => renderSite({ headline: "No body" }));
  const f = renderSite({
    brand: "Cafe",
    headline: "<img onerror=alert()>",
    intro: "Intro",
    section: "Details",
    button: "More",
    detail: "Menu",
    accent: "rose",
    style: "editorial",
  });
  assert.ok(f["index.html"].includes("&lt;img"));
  assert.ok(f["style.css"].includes("@media"));
});
test("Guest and account isolation, server checks, owner privacy, revision and deletion", async (t) => {
  const store = open(":memory:");
  const app = await createApp(store);
  const server = createServer((req, res) =>
    app(req, res, new URL(req.url, "http://localhost")),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  t.after(() => {
    server.close();
    store.close();
  });
  function client() {
    let cookie = "";
    return async (action, data = {}, expected = 200, origin = base) => {
      const response = await fetch(base + "/ecosystem/api/" + action, {
        method: "POST",
        headers: { origin, "content-type": "application/json", cookie },
        body: JSON.stringify(data),
      });
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      const body = await response.json();
      assert.equal(response.status, expected, action + " " + body.error);
      return body;
    };
  }
  const a = client(),
    b = client();
  await a("state", {}, 403, "https://elsewhere.test");
  const state = await a("state", { tier: "Pro" });
  assert.equal(state.tier, "Free");
  const guest = store.rows("sessions")[0].id;
  const thread = {
    id: "item",
    title: "Private",
    mode: "build",
    messages: [],
    versions: [
      { id: "one", files: { "index.html": "Hello", "style.css": "*{}" } },
    ],
  };
  store.put("chats:" + guest, "item", thread);
  await b("state");
  await b("read", { id: "item" }, 404);
  await a("admin/overview", {}, 403);
  await a("export", { id: "item", tier: "Pro" }, 402);
  await a("report", { url: "example.com" }, 400);
  await a(
    "submit",
    { id: "item", name: "Test", email: "me@example.com", consent: false },
    400,
  );
  const identity = {
    email: "member@example.com",
    password: "correct-horse+42",
  };
  await a("register", identity);
  const uid = store.rows("users")[0].id;
  await a("rename", { id: "item", title: "Bakery" });
  assert.equal((await a("read", { id: "item" })).title, "Bakery");
  store.put("billing", uid, {
    status: "active",
    tier: "Plus",
    end: Date.now() + 60000,
  });
  await a("save", {
    id: "item",
    files: { "index.html": "New", "style.css": "" },
  });
  assert.equal(
    (await a("restore", { id: "item", version: "one" })).versions.length,
    3,
  );
  assert.equal((await a("export", { id: "item" }))["index.html"], "Hello");
  await b("delete", { id: "item" }, 404);
  await a("logout");
  await a("state");
  await a("login", identity);
  await a("delete", { id: "item" });
  await a("read", { id: "item" }, 404);
  await a("delete-account", { password: identity.password, confirm: true });
  assert.equal(store.get("users", uid), null);
});

import {estimate,differences} from "../client/insights.js";
import {snapshot} from "../server/hosted.mjs";
test("Time study and Scan changes use the same units on both sides",()=>{
  assert.deepEqual(estimate(15,20,60),{hours:240,saved:144});
  assert.equal(estimate(90,4,0).saved,0);
  assert.deepEqual(differences({bytes:2048,time:217,latency:85},{bytes:1024,time:200,latency:95}).map(v=>v.change),[10,-17,-1]);
});
test("A hosted update is conditioned on its original session, account and document",async()=>{
  let patch;
  const store=snapshot([["sessions","abc",{id:"u"},"rev-s"],["users","u",{},"rev-u"],["chats:u","id",{title:"before"},"rev-t"]],"abc",()=>true,body=>{patch=body;return false});
  store.put("chats:u","id",{title:"after"});
  assert.equal(await store.flush(),false);
  assert.equal(patch.session_rev,"rev-s");
  assert.equal(patch.actor_rev,"rev-u");
  assert.deepEqual(patch.changes,[["chats:u","id",{title:"after"},"rev-t"]]);
});
