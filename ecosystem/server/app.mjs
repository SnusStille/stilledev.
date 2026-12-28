import { allowance, balance, creditConfig, rates } from "./credits.mjs";
import { readFileSync, existsSync } from "node:fs";
import {
  randomUUID,
  randomBytes,
  createHash,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";

import { fileURLToPath } from "node:url";
import { verifySession } from "../../lib/session.mjs";
import { cookie } from "../../lib/request.mjs";
import { COOKIE } from "../../lib/release.mjs";
import {
  open,
  defaults,
  checkConfig,
  partnerEntry,
  published,
} from "./store.mjs";
import { infer } from "./ai.mjs";
import { scan } from "./scan.mjs";
import {
  stripe,
  verifyEvent,
  reconcile,
  checkout,
  portal,
} from "./payments.mjs";
import { googleEnabled, beginGoogle, finishGoogle } from "./google.mjs";
import { commercialConfig, liveCheckout, customerPortal } from "./commercial.mjs";
import { testLinks, startTest, testAccount } from "./sandbox.mjs";
import { deliver } from "./requests.mjs";

const random = () => randomBytes(32).toString("hex");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const now = () => new Date().toISOString();
const size = (x) => Buffer.byteLength(JSON.stringify(x));
function requireThat(
  ok,
  status = 400,
  message = "Check your details and try again.",
) {
  if (!ok) throw Object.assign(Error(message), { status });
}
const clean = (v, n = 2400, min = 1) => {
  requireThat(
    typeof v === "string" &&
      v.trim().length >= min &&
      v.length <= n &&
      !v.includes("\0"),
  );
  return v.trim();
};
const emailOf = (v) => {
  const mail = clean(v, 254).toLowerCase();
  requireThat(
    /^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]{2,}$/.test(mail),
  );
  return mail;
};
const passwordHash = (p, s) =>
  promisify(scrypt)(p, s, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
const client = new URL("../client/", import.meta.url);
const active = new Set();
function addCost(row, model, result) {
  row.input += result.input;
  row.output += result.output;
  if (model.input === null || model.output === null) row.unknown++;
  else
    row.cost +=
      (model.input * result.input + model.output * result.output) / 1000000;
}
function usable(m) {
  return (
    m.active &&
    (m.provider === "local"
      ? !!process.env.BUDAI_GGUF && existsSync(process.env.BUDAI_GGUF)
      : !!process.env.ANTHROPIC_API_KEY && !!m.id)
  );
}
function safePlan(store, uid) {
  const b = store.get("billing", uid);
  return b?.status === "active" && b.end > Date.now() ? b.tier : "Free";
}
export async function createApp(store = open(), generate = infer) {
  if (!store.hosted && process.env.VERCEL_ENV === "production") throw Error("Development only");
  const assets = new Map();
  if (!store.hosted) {
  const { build } = await import("esbuild");
  for (const [name, type] of [
    ["index.html", "text/html"],
    ["style.css", "text/css"],
  ])
    assets.set(name, [type, readFileSync(new URL(name, client))]);
  const js = await build({
    entryPoints: [fileURLToPath(new URL("app.js", client))],
    bundle: true,
    format: "esm",
    target: "es2022",
    write: false,
    minify: true,
    legalComments: "inline",
  });
  assets.set("app.js", ["text/javascript", js.outputFiles[0].contents]);
  }
  let requests = 0;
  return async function app(req, res, url) {
    const done = async (value, status = 200) => {
      if (store.hosted && status < 400) {
        try {
          if (!(await store.flush())) throw Error();
        } catch {
          if (!res.headersSent) res.removeHeader("Set-Cookie");
          value = {error:"Could not save this change. Refresh your workspace and retry."};
          status = 409;
        }
      }
      if (res.writableEnded || res.destroyed) return;
      if (!res.headersSent)
        res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(value) + "\n");
    };
    const timed = new AbortController();
    res.on("close", () => timed.abort());
    const signal = AbortSignal.any([timed.signal, AbortSignal.timeout(100000)]);
    const cookieName = store.hosted ? "__Host-eco_sid" : "eco_sid";
    const ua = cookie(req, cookieName) || "";
    const ownerSession = () => {
      try {
        return (
          verifySession(cookie(req, COOKIE.session))?.role === "owner" &&
          cookie(req, COOKIE.devmode) === "1" &&
          cookie(req, COOKIE.preview) !== "1"
        );
      } catch {
        return false;
      }
    };
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Robots-Tag", "noindex,nofollow");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; base-uri 'none'; script-src 'self'; object-src 'none'; frame-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'none'; frame-ancestors 'self'",
    );
    try {
      const path = url.pathname.slice("/ecosystem/".length);
      const host = req.headers.host || "";
      const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
      const cloud = process.env.CODEX_PREVIEW_HOST;
      const hosted = cloud && req.headers.origin === "https://" + cloud;
      const base =
        process.env.ECO_ORIGIN ||
        (hosted ? "https://" + cloud : (local ? "http://" : "https://") + host);
      const allowed =
        local ||
        (!!cloud && host === cloud) ||
        (process.env.ECO_ORIGIN &&
          host === new URL(process.env.ECO_ORIGIN).host);
      requireThat(store.hosted || allowed, 403, "Private preview only.");
      const settings = () => creditConfig(store.get("settings", "config") || store.baseConfig || defaults);
      const config = settings();
      if (path === "api/webhook" && req.method === "POST") {
        const gateway = stripe();
        requireThat(gateway, 503);
        const raw = await read(req, 512000);
        let event;
        try {
          event = verifyEvent(
            gateway,
            raw,
            req.headers["stripe-signature"],
            process.env.STRIPE_WEBHOOK_SECRET,
          );
        } catch {
          return done({ error: "Invalid signature" }, 400);
        }
        await reconcile(store, event, config, gateway);
        return done({ received: true });
      }
      // The Cloud computer's private HTTP portal already authenticates its owner.
      // A standalone deployment always needs the studio's signed Devmode cookie.
      requireThat(
        store.hosted || local || host === cloud || ownerSession(),
        403,
        "Authorised development only.",
      );
      if (req.method === "GET") {
        if (path === "review") {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          return res.end(readFileSync(new URL("review.html", client)));
        }
        if (/^gallery\/[a-z]+\.webp$/.test(path)) {
          const image = new URL(path, client);
          if (!existsSync(image)) return done({}, 404);
          res.setHeader("Content-Type", "image/webp");
          return res.end(readFileSync(image));
        }
        const asset = assets.get(path || "index.html");
        if (!asset) return done({}, 404);
        res.setHeader("Content-Type", asset[0] + "; charset=utf-8");
        return res.end(asset[1]);
      }
      requireThat(
        req.method === "POST" &&
          path.startsWith("api/") &&
          req.headers.origin === base &&
          /^application\/json\b/.test(req.headers["content-type"] || ""),
        403,
        "Origin rejected.",
      );
      const action = path.slice(4);
      const ip = hash(req.socket.remoteAddress || "unknown");
      const rate = async (key, n, t = 60) =>
        requireThat(
          await store.count(key, n, t),
          429,
          "Please slow down and try again shortly.",
        );
      await rate("request:" + ip, 140);
      if (++requests % 50 === 0) store.purge();
      let b;
      try {
        b = JSON.parse(await read(req, action === "ask" ? 1600000 : 180000));
      } catch {
        return done({ error: "Invalid request." }, 400);
      }
      requireThat(b && typeof b === "object" && !Array.isArray(b));
      const setSession = (id, admin = false) => {
        if (ua) store.del("sessions", hash(ua));
        const token = random();
        store.put("sessions", hash(token), {
          id,
          admin,
          expires: Date.now() + (admin ? 3600000 : 86400000),
        });
        res.setHeader(
          "Set-Cookie",
          cookieName + "=" +
            token +
            "; HttpOnly; SameSite=Strict; Path=" + (store.hosted ? "/" : "/ecosystem/") + "; Max-Age=" +
            (admin ? 3600 : 86400) +
            (local ? "" : "; Secure"),
        );
      };
      const session = store.get("sessions", hash(ua));
      const valid = session && session.expires > Date.now();
      let uid = valid ? session.id : null;
      let user = uid ? store.get("users", uid) : null;
      if (user?.disabled) {
        store.del("sessions", hash(ua));
        requireThat(false, 403, "Account suspended.");
      }
      if (!uid || (!user && !uid.startsWith("g-"))) {
        requireThat(
          action === "state",
          401,
          "Reopen your workspace to renew your session.",
        );
        uid = "g-" + randomUUID();
        setSession(uid);
      }
      const owner =
        ownerSession() || (!store.hosted && valid && session.admin && uid === session.id);
      const guest = !user;
      const live=store.hosted && commercialConfig();
      // Preview access never authorizes a purchase, even with live credentials.
      if(live && !store.publicRelease) live.selling=false;
      const links=store.hosted && process.env.VERCEL_ENV!=="production" && !live?.selling && !store.get("billing",uid)?.subscription && owner && testLinks();
      const prices=live ? structuredClone(config.plans) : config.plans;
      if(live)for(const k of ["Plus","Pro"]){
        prices[k].price=live.prices[k].sek;
        prices[k].annual=null;
      }
      const sandbox = links && user && ["state","ask","save","export","restore","checkout","delete-account"].includes(action)
        ? await testAccount(uid) : null;
      const tier = sandbox?.status === "active" ? sandbox.tier : safePlan(store, uid),
        plan = config.plans[tier];
      const scope = "chats:" + uid,
        day = now().slice(0, 10),
        period = guest ? day : day.slice(0, 7);
      const meter = uid + "/" + period;
      const usage = () =>
        store.get("usage", meter) || {
          messages: 0,
          builds: 0,
          input: 0,
          output: 0,
          unknown: 0,
          cost: 0,
        };
      const wallet = () => balance(guest ? config.guest : plan, store.get("credits", meter), usage(), period);
      const choices = () => plan.models.filter((k) => usable(config.models[k]));
      const thread = () => {
        const v = store.get(scope, clean(b.id, 60));
        requireThat(v, 404, "Not found.");
        return v;
      };
      const save = (t) => {
        requireThat(size(t) <= 1200000, 413, "Project storage limit reached.");
        t.at = now();
        return store.put(scope, t.id, t);
      };
      const available = (key) =>
        requireThat(config.features[key], 403, "This feature is paused.");
      if (action === "state") {
        const history = store
          .rows(scope)
          .map(({ title, id, at, mode }) => ({ id, title, at, mode }));
        return done({
          email: user?.email,
          google: googleEnabled(),
          googleAccount: !!user?.googleId,
          owner: !!owner,
          tier,
          plan: prices[tier],
          plans: prices,
          usage: usage(),
          credits: wallet(),
          guest,
          history,
          features: config.features,
          proxy: process.env.ECO_CURATED_PROXY === "1",
          partner: published(config.partner),
          psi: !!process.env.PAGESPEED_KEY,
          models: choices().map((k) => ({
            key: k,
            name: config.models[k].id,
            vision: config.models[k].provider === "anthropic",
          })),
          billing: store.get("billing", uid),
          invoices: store.rows("invoices:" + uid),
          hosted: !!store.hosted,
          live: !!live?.selling,
          tax: live?.selling ? live.tax : null,
          payments: store.hosted ? !!links || !!live?.selling : !!stripe() && config.features.checkout,
          sandbox: sandbox || null,
        });
      }
      if (action === "unlock") {
        await rate("unlock:" + ip, 6, 900);
        const key = process.env.ECO_OWNER_KEY;
        requireThat(
          key?.length >= 32 &&
            timingSafeEqual(
              Buffer.from(hash(key)),
              Buffer.from(hash(clean(b.key, 180))),
            ),
          403,
          "Owner access required.",
        );
        setSession(uid, true);
        return done({ ok: true });
      }
      if (action.startsWith("admin/")) {
        requireThat(owner, 403, "Owner access required.");
        if (action === "admin/settings") {
          try {
            checkConfig(b.config);
          } catch {
            return done(
              { error: "Invalid configuration. No changes saved." },
              400,
            );
          }
          store.put("settings", "config", b.config);
        } else if (action === "admin/partner") {
          let entry;
          try {
            entry = partnerEntry(
              config.partner,
              b,
              store.get("partner", b.reference),
            );
          } catch {
            return done({ error: "Check the partner details." }, 400);
          }
          store.put("partner", entry.reference, entry);
        } else if (action === "admin/user") {
          const u = store.get("users", clean(b.uid, 64));
          requireThat(u);
          requireThat(Number.isSafeInteger(b.credits) && b.credits >= 0 && b.credits <= 1100000);
          store.put("users", u.id, {
            ...u,
            disabled: !!b.disabled,
            beta: !!b.beta,
          });
          store.put("credits", u.id + "/" + day.slice(0, 7), {
            credits: b.credits,
          });
        } else if (action === "admin/retry")
          await deliver(store, clean(b.id, 64));
        else requireThat(action === "admin/overview");
        const accounts = store
          .rows("users")
          .map(({ id, email, disabled, beta, at }) => ({
            id,
            email,
            disabled,
            beta,
            at,
            tier: safePlan(store, id),
            billing: store.get("billing", id),
            credits: allowance(store.get("credits", id + "/" + day.slice(0, 7))),
          }));
        return done({
          config: settings(),
          accounts,
          usage: store.rows("usage"),
          sales: store.rows("sales"),
          leads: store.rows("inquiries").map(
            ({id, service, name, email, delivery, requirements, at}) =>
              ({id, service, name, email, delivery, requirements, at}),
          ),
          partner: store.rows("partner"),
          events: store.rows("events").slice(0, 50),
          receipts: store.rows("receipts").length,
        });
      }
      if (action === "logout") {
        store.del("sessions", hash(ua));
        return done({ ok: true });
      }
      if (action === "google-start" || action === "google-finish") {
        requireThat(googleEnabled(),503,"Google sign-in is unavailable. Use email instead.");
        requireThat(guest && valid,403);
        await rate("auth:" + ip,12,900);
        if(action==="google-start"){
          const {url,transaction}=await beginGoogle(base);
          store.put("sessions",hash(ua),{...session,google:transaction});
          return done({url});
        }
        let profile;
        try { profile=await finishGoogle(base,session.google,b); }
        catch {return done({error:"Google sign-in expired or could not be verified. Try again."},403);}
        const email=emailOf(profile.email);
        const account=store.hosted ? await store.googleAccount(email)
          : store.get("users",store.get("emails",email)||"");
        if(account){
          // Never merge by email. A password account or a reassigned address
          // is not proof of ownership of an existing Google identity.
          requireThat(!account.disabled && account.googleId===profile.subject,403,
            "This address already has an account. Use its original sign-in method.");
          setSession(account.id);
        } else {
          available("registration");
          const id=randomUUID();
          store.transaction(()=>{
            store.put("users",id,{id,email,googleId:profile.subject,at:now(),beta:false});
            store.put("emails",email,id);
            for(const t of store.rows(scope))store.put("chats:"+id,t.id,t);
            store.wipe(scope);
          });
          setSession(id);
        }
        return done({ok:true});
      }
      if (action === "register" || action === "login") {
        await rate("auth:" + ip, 12, 900);
        const email = emailOf(b.email),
          password = clean(b.password, 180, 12);
        const previous = store.get("emails", email);
        const account = previous ? store.get("users", previous) : null;
        const salt = account?.salt || random();
        const digest = await passwordHash(password, salt);
        if (action === "register") {
          available("registration");
          requireThat(
            guest && !store.get("emails", email),
            409,
            "Unable to register. Try signing in.",
          );
          const id = randomUUID();
          store.transaction(() => {
            store.put("users", id, {
              id,
              email,
              salt,
              digest: digest.toString("hex"),
              at: now(),
              beta: false,
            });
            store.put("emails", email, id);
            for (const t of store.rows(scope))
              store.put("chats:" + id, t.id, t);
            store.wipe(scope);
          });
          setSession(id);
        } else {
          requireThat(
            account &&
              !account.disabled && !account.googleId &&
              timingSafeEqual(digest, Buffer.from(account.digest, "hex")),
            403,
            "Unable to sign in.",
          );
          setSession(account.id);
        }
        return done({ ok: true });
      }
      if (action === "delete-account") {
        requireThat(
          user &&
            b.confirm === true &&
            !store.get("billing", uid)?.subscription && !(sandbox && ["active","pending","refunded","failed"].includes(sandbox.status)),
          409,
          "Cancel active subscriptions first.",
        );
        if(user.googleId) {
          requireThat(session.expires-Date.now()>86400000-300000 && b.email===user.email,
            403,"Sign out and sign back in with Google, then confirm your email within five minutes.");
        } else requireThat(
          timingSafeEqual(
            await passwordHash(clean(b.password, 180, 12), user.salt),
            Buffer.from(user.digest, "hex"),
          ),
          403,
        );
        store.transaction(() => {
          store.wipe(scope);
          store.del("users", uid);
          store.del("billing", uid);
          store.wipe("invoices:" + uid);
          store.del("credits", meter);
          store.del("usage", meter);
          store.del("emails", user.email);
          store.del("sessions", hash(ua));
          const customer = store.get("customers", uid);
          if (customer) {
            store.del("owners", customer);
            store.del("customers", uid);
          }
        });
        return done({ ok: true });
      }
      if(store.hosted && action==="portal"){
        requireThat(user && live && store.get("customers",uid),403,"No billing account available.");
        await rate("billing:"+uid,5);
        return done({url:await customerPortal(live,store.get("customers",uid))});
      }
      if(store.hosted && action==="checkout" && live?.selling){
        requireThat(user && b.period==="month" && b.renew===true && b.personal===true &&
          b.live===true && b.tax===live.tax && ["Plus","Pro"].includes(b.tier) && b.total===prices[b.tier].price && b.credits===prices[b.tier].credits,
          400,"Review the current subscription terms and price.");
        await rate("billing:"+uid,5);
        return done({url:await liveCheckout(store,user,live,b.tier)});
      }
      if (action === "checkout" && store.hosted) {
        requireThat(process.env.VERCEL_ENV!=="production",403,"New subscriptions are currently closed.");
        requireThat(user && links,403,"Owner test access required.");
        requireThat(b.live!==true && b.renew===true && b.period==="month" && ["Plus","Pro"].includes(b.tier) &&
          b.total===prices[b.tier].price && b.credits===prices[b.tier].credits &&
          config.plans[b.tier].price===defaults.plans[b.tier].price,400,"Review the test subscription before continuing.");
        requireThat(!sandbox || sandbox.status==="canceled",409,"Manage the current sandbox subscription first.");
        await rate("billing:" + uid, 5);
        return done({url:startTest(store,uid,b.tier,links)});
      }
      if (action === "checkout" || action === "portal") {
        requireThat(
          user && stripe(),
          403,
          "Stripe test credentials are required.",
        );
        if (action === "checkout") {
          requireThat(["Plus", "Pro"].includes(b.tier) && ["month", "year"].includes(b.period) &&
            b.live !== true && b.renew === true && b.credits === prices[b.tier].credits &&
            b.total === prices[b.tier][b.period === "year" ? "annual" : "price"],
            400, "Review the current test subscription.");
        }
        await rate("billing:" + uid, 8);
        const url =
          action === "checkout"
            ? await checkout(
                store,
                user,
                config,
                b.tier,
                b.period,
                base + "/ecosystem/",
                b.ref,
              )
            : await portal(store, user, base + "/ecosystem/");
        return done({ url });
      }
      if (action === "click") {
        await rate("host-link:" + uid, 15);
        const p = published(config.partner);
        store.put("events", randomUUID(), {
          type: "host-click",
          code: p.code,
          at: now(),
        });
        return done({ ok: true });
      }
      if (action === "report") {
        available("scan");
        await rate("scan:" + ip, 5, 300);
        requireThat(b.permission === true);
        let report;
        try {
          report = await scan(clean(b.url, 1500), signal);
        } catch {
          return done(
            {
              error:
                "Unable to read this public HTML page safely. Check the URL and preview restrictions.",
            },
            422,
          );
        }
        const id = randomUUID();
        store.put("reports", id, {
          uid,
          report,
          expires: Date.now() + 3600000,
        });
        return done({ id, report });
      }
      if (action === "read") return done(thread());
      if (action === "search") {
        const q = clean(b.term, 120).toLowerCase();
        return done(
          store
            .rows(scope)
            .filter(
              (t) =>
                t.title.toLowerCase().includes(q) ||
                t.messages.some((m) => m.content.toLowerCase().includes(q)),
            )
            .map(({ id, title }) => ({ id, title })),
        );
      }
      if (action === "rename") {
        const t = thread();
        t.title = clean(b.title, 85);
        return done(save(t));
      }
      if (action === "delete") {
        store.del(scope, thread().id);
        return done({ ok: true });
      }
      if (action === "save" || action === "restore" || action === "export") {
        const t = thread();
        requireThat(t.mode === "build" && t.versions.length);
        if (action === "export") {
          requireThat(plan.export, 402, "Code export needs Plus.");
          return done(t.versions.at(-1).files);
        }
        requireThat(plan.save, 402, "Saving custom revisions needs Plus.");
        const files =
          action === "restore"
            ? t.versions.find((v) => v.id === b.version)?.files
            : b.files;
        requireThat(
          files &&
            size(files) < 120000 &&
            Object.keys(files).sort().join(",") === "index.html,style.css" &&
            Object.values(files).every((v) => typeof v === "string"),
        );
        t.versions.push({ id: randomUUID(), files, at: now() });
        return done(save(t));
      }
      if (action === "submit") {
        const t = thread();
        requireThat(
          ["automate", "scan", "custom", "quick"].includes(t.mode) &&
            t.messages.length >= 2 &&
            b.consent === true &&
            b.revision === t.messages.length,
        );
        const existing = store.get("inquiries", t.id);
        if (existing) return done({ id: t.id, delivery: existing.delivery });
        await rate("lead:" + ip, 4, 3600);
        const lead = {
          id: t.id,
          at: now(),
          service: t.mode,
          name: clean(b.name, 100, 2),
          email: emailOf(b.email),
          requirements: {
            goal: clean(b.goal, 1600),
            tools: clean(b.tools, 500),
            timing: clean(b.timing, 320),
            hosting: !!b.hosting,
          },
          report: t.report,
          selected: t.selected,
          transcript: t.messages,
          delivery: store.hosted ? "inbox" : "preview",
        };
        const model = config.models[choices()[0]];
        requireThat(model, 503, "No AI model available for the summary.");
        requireThat(
          !active.has("brief:" + t.id),
          409,
          "This request is already being prepared.",
        );
        active.add("brief:" + t.id);
        let result;
        try {
          result = await generate({
            model,
            task: "brief",
            history: t.messages,
            prompt:
              "Summarise the request: " +
              JSON.stringify(lead.requirements) +
              " " +
              (lead.selected || []).join(", "),
            emit: () => {},
            signal,
          });
        } finally {
          active.delete("brief:" + t.id);
        }
        const summaryUsage = usage();
        addCost(summaryUsage, model, result);
        store.put("usage", meter, summaryUsage);
        lead.summary = result.text;
        if (!store.get("inquiries", t.id)) {
          store.put("inquiries", t.id, lead);
          if (!store.hosted) await deliver(store, t.id);
        }
        return done({
          id: t.id,
          delivery: store.get("inquiries", t.id).delivery,
        });
      }
      requireThat(action === "ask", 404);
      const mode = b.mode;
      requireThat(
        ["automate", "scan", "custom", "quick", "chat", "build"].includes(mode),
      );
      const service = !["chat", "build"].includes(mode),
        task = ["custom", "quick"].includes(mode) ? "automate" : mode;
      if (!service && config.betaOnly)
        requireThat(
          user?.beta || owner,
          403,
          "Beta access required. Service enquiries remain open.",
        );
      if (!service) available(task);
      else if (["scan", "automate"].includes(mode)) available(mode);
      await rate("ask:" + ip, 14);
      if (service) await rate("consult:" + ip, 80, 86400);
      if (guest && !service) await rate("visitor:" + ip, 60, 86400);
      const prompt = clean(b.prompt, 4000);
      const t = b.id
        ? thread()
        : {
            id: randomUUID(),
            title: prompt.slice(0, 60),
            mode,
            messages: [],
            versions: [],
          };
      requireThat(
        t.mode === mode &&
          !store.get("inquiries", t.id) &&
          t.messages.length < 100,
        409,
        "Start a new conversation.",
      );
      if (mode === "scan" && !t.report) {
        const record = store.get("reports", clean(b.report, 60));
        requireThat(
          record?.uid === uid && record.expires > Date.now(),
          409,
          "Scan expired. Run it again.",
        );
        t.report = record.report;
        t.selected = t.report.checks
          .filter((_, i) => b.selected?.includes(i))
          .map((v) => v.name);
      }
      if (b.edit !== undefined) {
        requireThat(
          Number.isInteger(b.edit) && t.messages[b.edit]?.role === "user",
        );
        t.messages = t.messages.slice(0, b.edit);
      }
      let key = b.model || choices()[0];
      requireThat(choices().includes(key), 403, "Select an available model.");
      let model = config.models[key];
      let file = "";
      if (b.attachment) {
        requireThat(plan.files, 402, "File uploads need Plus.");
        if (b.attachment.type === "text/plain")
          file = "\nDocument:\n" + clean(b.attachment.text, 12000);
        else
          requireThat(
            model.provider === "anthropic" &&
              ["image/jpeg", "image/webp", "image/png"].includes(
                b.attachment.type,
              ) &&
              /^[A-Za-z0-9+/]+=*$/.test(b.attachment.data),
          );
      }
      const kind = mode === "build" ? "builds" : "messages";
      const quota = usage();
      requireThat(
        service || wallet().remaining >= rates[mode],
        402,
        "You don’t have enough credits for this request.",
      );
      requireThat(
        !active.has(uid) &&
          !(model.provider === "local" && active.has("local")),
        429,
        "Another answer is in progress.",
      );
      active.add(uid);
      if (model.provider === "local") active.add("local");
      if (!service) {
        quota[kind]++;
        store.put("usage", meter, quota);
      }
      const send = (o) => {
        if (!res.destroyed) res.write(JSON.stringify(o) + "\n");
      };
      res.writeHead(200, {
        "Content-Type": "application/x-ndjson",
        "X-Accel-Buffering": "no",
      });
      send({ started: true });
      try {
        let context = "";
        if (t.report)
          context =
            "Website: " +
            t.report.url +
            ". Reported issues, not passes: " +
            JSON.stringify(
              t.report.checks
                .filter(
                  (c) =>
                    !c.good &&
                    (!t.selected.length || t.selected.includes(c.name)),
                )
                .map((c) => [c.name, c.observed, c.fix]),
            ) +
            "\n";
        if (mode === "build" && t.versions.length)
          context =
            "Previous source: " +
            JSON.stringify(t.versions.at(-1).files).slice(
              0,
              model.provider === "local" ? 1650 : plan.context - 4000,
            ) +
            "\n";
        const custom =
          (mode === "quick"
            ? "Collect one IT support request. Ask about device, provider, timing and budget. Never request passwords. "
            : mode === "custom"
              ? "Ask about player loop and devices for games, Luau and persistence for Roblox experiences, framework and permissions for FiveM resources, runtime and input/output for scripts, data direction and failure handling for integrations. For AI and automation clarify what needs human approval and how sensitive data is handled. Ask only what fits the project. Never request tokens, passwords or source credentials. If hosting is relevant, ask if they have an existing provider. Stilledev develops projects and HostHuset is an optional infrastructure partner. Do not promise prices, compatibility or discounts. Collect the goal, user, platform, constraints, timing and budget. "
              : config.prompts[task] === defaults.prompts[task]
                ? ""
                : "override:" + config.prompts[task]) +
          (service
            ? " Only if relevant, HostHuset is an optional Swedish web, VPS or game server host. Never promise prices or codes."
            : "");
        let produced = false;
        const run = () =>
          generate({
            model,
            task,
            history: t.messages,
            prompt: (context + prompt + file).slice(
              -(model.provider === "local" ? 4050 : plan.context),
            ),
            attachment: file ? null : b.attachment,
            emit: (text) => {
              produced = true;
              send({ text });
            },
            custom,
            context: plan.context,
            signal,
          });
        let result;
        try {
          result = await run();
        } catch (error) {
          const backup = config.fallback;
          if (
            !backup ||
            !choices().includes(backup) ||
            backup === key ||
            produced ||
            signal.aborted ||
            model.provider !== config.models[backup].provider
          )
            throw error;
          key = backup;
          model = config.models[key];
          send({ using: model.id });
          result = await run();
        }
        if (signal.aborted || (mode === "build" ? !result.files : !result.text?.trim())) throw Error();
        if (mode === "scan" && t.messages.length === 0 && result.text) {
          const issues = t.report.checks.filter(
            (c) =>
              !c.good && (!t.selected.length || t.selected.includes(c.name)),
          );
          if (issues.length)
            result.text =
              "**From your scan**\n\n" +
              issues.map((c) => "- " + c.name + " · " + c.fix).join("\n") +
              "\n\n" +
              result.text;
        }
        if (result.text && service && !result.text.includes("?")) {
          const question =
            mode === "scan"
              ? "Which change matters most to your visitors?"
              : mode === "custom"
                ? "What should visitors be able to do first?"
                : mode === "quick"
                  ? "Which device or service are you using?"
                  : "What should happen automatically, and where should a person review it?";
          result.text += "\n\n" + question;
        }
        addCost(quota, model, result);
        store.put("usage", meter, quota);
        if (result.files)
          t.versions.push({ id: randomUUID(), files: result.files, at: now() });
        t.messages.push(
          { role: "user", content: prompt, at: now() },
          {
            role: "assistant",
            content:
              result.text ||
              "Created revision " +
                t.versions.length +
                ". Open the preview or inspect the files.",
            at: now(),
          },
        );
        if (
          (b.id && !store.get(scope, b.id)) ||
          (!guest && !store.get("users", uid))
        )
          throw Error();
        return done({ thread: save(t) });
      } catch {
        if (!service) {
          quota[kind]--;
          store.put("usage", meter, quota);
        }
        store.put("events", randomUUID(), {
          type: "generation-interrupted",
          at: now(),
          model: key,
        });
        return done({
          error:
            "Generation interrupted. No credit was spent. Try a shorter prompt.",
        });
      } finally {
        active.delete(uid);
        if (model.provider === "local") active.delete("local");
      }
    } catch (e) {
      if (!e.status)
        store.put("events", randomUUID(), { type: "request-error", at: now() });
      return done(
        {
          error: e.status
            ? e.message
            : "Service unavailable. Please try again.",
        },
        e.status || 503,
      );
    }
  };
}
async function read(req, n) {
  if (req.ecoBytes) { requireThat(req.ecoBytes.length <= n,413); return req.ecoBytes; }
  let size = 0;
  const chunks = [];
  for await (const part of req) {
    size += part.length;
    requireThat(size <= n, 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
