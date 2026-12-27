import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { balance, creditConfig } from "../server/credits.mjs";
import { defaults, open } from "../server/store.mjs";
import { createApp } from "../server/app.mjs";

test("Previous settings, extra grants and usage migrate without a second allowance", () => {
  const config = creditConfig({
    guest: { messages: 5, builds: 1 },
    plans: { Plus: { messages: 250, builds: 15, price: 149 } },
  });
  assert.equal(config.guest.credits, 15);
  assert.deepEqual(config.plans.Plus, { credits: 400, price: 149 });
  assert.deepEqual(creditConfig(config), config);
  const oldUsage = { messages: 33, builds: 3 };
  const b = balance(config.plans.Plus, { messages: 1, builds: 2 }, oldUsage, "2026-12");
  assert.equal(b.remaining, 358);
  assert.equal(b.reset, "2027-01-01T00:00:00.000Z");
  assert.equal(balance(config.guest, null, oldUsage, "2028-02-28").reset, "2028-02-29T00:00:00.000Z");
  assert.equal(balance(defaults.plans.Free, null, oldUsage, "2026-12").remaining, 0);
});

test("The API shares one credit balance, refunds failure and only upgrades a paid account", async t => {
  const store = open(":memory:");
  const previous = process.env.BUDAI_GGUF;
  process.env.BUDAI_GGUF = process.execPath;
  const app = await createApp(store, async ({ task, prompt }) => {
    if (prompt === "fail") throw Error("offline");
    return { input: 5, output: 4, text: "Result", files: task === "build" ? { "index.html": "OK" } : null };
  });
  const server = createServer((req, res) => app(req, res, new URL(req.url, "http://localhost")));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    store.close();
    if (previous === undefined) delete process.env.BUDAI_GGUF;
    else process.env.BUDAI_GGUF = previous;
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  let cookie = "";
  async function send(action, data = {}, status = 200) {
    const response = await fetch(origin + "/ecosystem/api/" + action, {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    cookie = response.headers.get("set-cookie")?.split(";")[0] || cookie;
    const packet = JSON.parse((await response.text()).trim().split("\n").at(-1));
    assert.equal(response.status, status, packet.error);
    return packet;
  }
  async function remaining() { return (await send("state")).credits.remaining; }
  assert.equal(await remaining(), 15);
  assert.ok((await send("ask", { mode: "chat", prompt: "hello" })).thread);
  assert.ok((await send("ask", { mode: "build", prompt: "build", credits: 0 })).thread);
  assert.equal(await remaining(), 4);
  await send("ask", { mode: "build", prompt: "again", credits: 500 }, 402);
  assert.match((await send("ask", { mode: "chat", prompt: "fail" })).error, /interrupted/);
  assert.ok((await send("ask", { mode: "custom", prompt: "service" })).thread);
  assert.equal(await remaining(), 4);
  const sid = createHash("sha256").update(cookie.split("=")[1]).digest("hex");
  const uid = "account";
  store.put("users", uid, { id: uid });
  store.put("sessions", sid, { id: uid, expires: Date.now()+60000 });
  assert.equal(await remaining(), 40);
  await send("ask", { mode: "build", prompt: "build" });
  store.put("billing", uid, { tier: "Plus", status: "active", end: Date.now()+60000 });
  assert.equal(await remaining(), 390);
  store.put("billing", uid, { tier: "Plus", status: "past_due", end: Date.now()+60000 });
  assert.equal(await remaining(), 30);
});
