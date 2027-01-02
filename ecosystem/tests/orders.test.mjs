import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { invoiceConfig, manageOrder } from "../server/orders.mjs";
import { receiveLive } from "../server/commercial.mjs";

const fields = {
  action: "order-save",
  id: randomUUID(),
  title: "Midnight Rally",
  category: "game",
  customer_email: "test@example.com",
  customer_name: "Test Studio",
  days: 30,
  amount: 1,
  lines: [
    { description: "Development", quantity: 1, unit: 4200000 },
    { description: "3D model", quantity: 2, unit: 920050 },
  ],
};

function setup() {
  let row,
    invoice,
    customer,
    attempts = new Set();
  const io = {
    async insert(t, v) {
      assert.equal(t, "stille_orders");
      if (row) throw { status: 409 };
      row = {
        ...v,
        number: 1001,
        status: "draft",
        phase: "planned",
        revision: randomUUID(),
      };
      return [row];
    },
    async select() {
      return [row];
    },
    async patch(t, q, v) {
      if (!q.endsWith(row.revision)) return [];
      row = { ...row, ...v };
      return [row];
    },
  };
  const api = {
    customers: {
      async create(v) {
        customer = { ...v, id: "cus_sample", livemode: true };
        return customer;
      },
      async retrieve() {
        return customer;
      },
    },
    invoices: {
      async create(v) {
        assert.equal(v.auto_advance, false);
        assert.equal(v.pending_invoice_items_behavior, "exclude");
        invoice = {
          ...v,
          livemode: true,
          id: "in_test",
          status: "draft",
          amount_due: 0,
          total: 0,
          lines: { data: [] },
          default_tax_rates: [],
        };
        return invoice;
      },
      async retrieve() {
        return invoice;
      },
      async finalizeInvoice(k, v) {
        assert.equal(v.auto_advance, false);
        invoice.status = "open";
        return invoice;
      },
    },
    invoiceItems: {
      async create(v, { idempotencyKey: k }) {
        if (attempts.has(k)) return;
        attempts.add(k);
        const amount = v.quantity * Number(v.unit_amount_decimal);
        invoice.lines.data.unshift({ ...v, amount });
        invoice.total += amount;
        invoice.amount_due += amount;
        if (api.loseResponse) {
          api.loseResponse = false;
          throw new Error("timeout");
        }
      },
    },
  };
  const cfg = { live: true, api, mode: "no_vat" };
  const act = (action, body = {}) =>
    manageOrder(
      {
        id: row?.id,
        revision: row?.revision,
        action: "order-" + action,
        ...body,
      },
      io,
      cfg,
    );
  return {
    cfg,
    io,
    api,
    act,
    invoice: () => invoice,
    row: () => row,
    customer: () => customer,
  };
}
test("Order totals are calculated in whole öre. Duplicate IDs and invalid forms are guarded.", async () => {
  const { act } = setup();
  for (const bad of [
    { days: 0 },
    { id: [fields.id] },
    { project_id: "x" },
    { lines: [] },
    { lines: Array(13).fill(fields.lines[0]) },
    ...[0, -1, 2.1, 100000000, "7"].map((unit) => ({
      lines: [{ ...fields.lines[0], unit }],
    })),
  ])
    assert.equal((await act("save", { ...fields, ...bad })).status, 400);
  const saved = await act("save", fields);
  assert.equal(saved.data.order.amount, 6040100);
  assert.equal(
    (await act("save", { ...fields, revision: null })).data.order.number,
    1001,
  );
  assert.equal(
    (await act("save", { ...fields, revision: null, title: "Other" })).status,
    409,
  );
  assert.equal(
    (await act("phase", { phase: "review" })).data.order.phase,
    "review",
  );
  assert.equal(
    (await act("save", { ...fields, revision: saved.data.order.revision }))
      .status,
    409,
  );
});
test("Missing VAT blocks issuing. Nonproduction cannot use live keys.", async () => {
  assert.equal(
    invoiceConfig({ STUDIO_INVOICE_KEY: "rk_live_example" }).api,
    null,
  );
  assert.equal(
    invoiceConfig({
      VERCEL_ENV: "production",
      STUDIO_INVOICE_KEY: "rk_test_example",
    }).api,
    null,
  );
  assert.equal(invoiceConfig({ STUDIO_INVOICE_TAX: "inclusive" }).mode, null);
  const { cfg, act, row } = setup();
  await act("save", fields);
  cfg.mode = null;
  assert.equal((await act("prepare")).status, 409);
  assert.equal(row().status, "draft");
});
test("An interrupted Stripe request can be retried without duplicate invoice items", async () => {
  const { act, api, row, invoice, customer } = setup();
  await act("save", fields);
  api.loseResponse = true;
  assert.equal((await act("prepare")).status, 502);
  assert.equal(row().status, "preparing");
  assert.equal((await act("prepare")).data.order.status, "stripe_draft");
  assert.equal(invoice().total, 6040100);
  assert.equal(invoice().lines.data.length, 2);
  assert.equal((await act("save", fields)).status, 409);
  assert.equal((await act("issue")).status, 409);
  invoice().lines.data[0].description = "Different";
  assert.equal((await act("issue", { confirm: 1001 })).status, 409);
  invoice().lines.data[0].description = "3D model";
  customer().email = "changed@example.com";
  assert.equal((await act("issue", { confirm: 1001 })).status, 409);
});
test("One winner on concurrent prepare. Verified delayed events re-read Stripe and never regress paid orders.", async () => {
  const { act, cfg, io, row, invoice } = setup();
  await act("save", fields);
  assert.deepEqual(
    (await Promise.all([act("prepare"), act("prepare")]))
      .map((x) => x.status)
      .sort(),
    [200, 409],
  );
  assert.equal(
    (await act("issue", { confirm: 1001 })).data.order.status,
    "open",
  );
  assert.equal((await act("phase", { phase: "cancelled" })).status, 409);
  const secret = randomUUID();
  const raw = JSON.stringify({
    type: "invoice.payment_failed",
    livemode: true,
    data: { object: invoice() },
  });
  const sig = Stripe.webhooks.generateTestHeaderString({
    payload: raw,
    secret,
  });
  const deliver = (s) => receiveLive(raw, s, { secret, orderConfig: cfg }, io);
  assert.equal(await deliver("bad"), 400);
  Object.assign(invoice(), {
    status: "paid",
    amount_remaining: 0,
    amount_paid: 100,
  });
  await assert.rejects(deliver(sig), /payment amount/);
  assert.equal(row().status, "open");
  invoice().amount_paid = 6040100;
  assert.equal(await deliver(sig), 200);
  assert.equal(row().status, "paid");
  const rev = row().revision;
  assert.equal(await deliver(sig), 200);
  assert.equal(row().revision, rev);
  invoice().status = "open";
  assert.equal((await act("sync")).status, 409);
  assert.equal(row().status, "paid");
});

test("Only a deliberate exemption for this order enables a draft with an unset VAT policy", async () => {
  const { act, cfg, customer } = setup();
  cfg.mode = null;
  cfg.confirmExemption = true;
  assert.equal(
    (await act("save", { ...fields, bill_street: "Testgatan" })).status,
    400,
  );
  await act("save", {
    ...fields,
    bill_street: "Testgatan",
    bill_city: "Göteborg",
    bill_postcode: "411 01",
  });
  assert.equal((await act("prepare")).status, 409);
  assert.equal(
    (await act("prepare", { lowTurnoverExemption: 1002 })).status,
    409,
  );
  assert.equal(
    (await act("prepare", { lowTurnoverExemption: 1001 })).data.order.tax_mode,
    "no_vat",
  );
  assert.equal(customer().address.postal_code, "41101");
  assert.equal(
    (await act("issue", { confirm: 1001 })).data.order.status,
    "open",
  );
  assert.equal(
    invoiceConfig({ STUDIO_INVOICE_TAX: "off" }).confirmExemption,
    false,
  );
});

test("Invoice due windows apply to all pages and only open balances", async () => {
  let params;
  const io = {select: async (table, query) => {
    assert.equal(table, "stille_orders");
    params = new URLSearchParams(query);
    return [];
  }};
  for (const filter of ["overdue","due_soon","paid"]) {
    const before = Date.now();
    const result = await manageOrder({action:"order-list",filter,offset:25,search:"SD-1087"},io,{});
    assert.equal(result.status,200);
    assert.equal(params.get("number"),"eq.1087");
    assert.equal(params.get("offset"),"25");
    if (filter === "paid") {
      assert.equal(params.get("status"),"eq.paid");
      assert.equal(params.has("due_at"),false);
      continue;
    }
    assert.equal(params.get("order"),"due_at.asc,number.desc");
    assert.equal(params.get("status"),"eq.open");
    assert.equal(params.get("remaining"),"gt.0");
    const [first, last] = params.getAll("due_at");
    const at = Date.parse(first.split(/\.(.*)/s)[1]);
    assert.ok(at >= before && at <= Date.now());
    if (filter === "overdue") {
      assert.match(first,/^lt\./);
      assert.equal(last,undefined);
    } else {
      assert.match(first,/^gte\./);
      assert.equal(last,"lt."+new Date(at+7*86400000).toISOString());
    }
  }
});
