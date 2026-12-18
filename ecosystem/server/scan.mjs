import { readFileSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { Agent, fetch, ProxyAgent } from "undici";
import ip from "ipaddr.js";
import { load } from "cheerio";
import { performance } from "node:perf_hooks";

// Read public documents only. No raw sockets, script execution or port discovery.
export function urlOf(value) {
  if (typeof value !== "string" || value.length > 1500 || /[\s\\]/.test(value))
    throw Error("url");
  const u = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.port ||
    !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,63}$/.test(u.hostname) ||
    /(^|\.)(local|localhost|test|internal|onion|invalid|arpa|lan|home|localdomain)$/.test(
      u.hostname,
    )
  )
    throw Error("url");
  u.hash = "";
  u.search = "";
  return u;
}
export function publicIP(address) {
  const addr = ip.parse(address);
  if (addr.range() !== "unicast") return false;
  return addr.kind() === "ipv4"
    ? !addr.match(ip.parse("168.63.129.16"), 32)
    : addr.match(ip.parse("2000::"), 3);
}
const allowedPreview = new Set([
  "www.stilledev.se",
  "stilledev.se",
  "stillemaklarna.vercel.app",
  "hosthuset.se",
  "example.com",
  "www.example.com",
]);
async function readPage(input, signal, head = false, home = null) {
  let u = urlOf(input);
  for (let i = 0; i < 4; i++) {
    if (home && home !== u.origin) throw Error("origin");
    // Some managed cloud workspaces require an outbound proxy. It may resolve
    // names itself, so only allow the exact curated pages there.
    const proxy = process.env.ECO_CURATED_PROXY === "1";
    if (proxy && !allowedPreview.has(u.hostname)) throw Error("curated");
    let dispatcher;
    if (proxy)
      dispatcher = new ProxyAgent({
        uri: process.env.HTTPS_PROXY,
        requestTls: process.env.ECO_PROXY_CA
          ? { ca: readFileSync(process.env.ECO_PROXY_CA) }
          : undefined,
      });
    else {
      const records = await lookup(u.hostname, { all: true, verbatim: false });
      if (!records.length || !records.every((r) => publicIP(r.address)))
        throw Error("private");
      const a = records[0];
      dispatcher = new Agent({
        connect: {
          autoSelectFamily: false,
          lookup: (_host, opts, cb) =>
            opts.all ? cb(null, [a]) : cb(null, a.address, a.family),
        },
      });
    }
    let response;
    try {
      const t = performance.now();
      response = await fetch(u, {
        dispatcher,
        signal,
        redirect: "manual",
        method: head ? "HEAD" : "GET",
        headers: {
          accept: "text/html",
          "user-agent": "Stilledev-Scan/1.0 (+https://stilledev.se)",
        },
      });
      const latency = Math.round(performance.now() - t),
        h = response.headers;
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        if (!h.get("location")) throw Error("redirect");
        const next = urlOf(new URL(h.get("location"), u).href);
        if (u.protocol === "https:" && next.protocol !== "https:")
          throw Error("downgrade");
        u = next;
        continue;
      }
      if (head) return response.status;
      if (!response.ok || !/^text\/html\b/i.test(h.get("content-type") || ""))
        throw Error("html");
      const body = [];
      let bytes = 0;
      for await (const part of response.body) {
        bytes += part.byteLength;
        if (bytes > 1500000) throw Error("size");
        body.push(part);
      }
      return {
        url: u.href,
        html: Buffer.concat(body).toString("utf8"),
        headers: h,
        bytes,
        latency,
        time: Math.round(performance.now() - t),
        redirects: i,
        proxy,
      };
    } finally {
      await response?.body?.cancel().catch(() => {});
      await dispatcher.destroy();
    }
  }
  throw Error("redirect");
}
export function inspect(page) {
  const { url, html, headers, bytes, latency, time, redirects, proxy } = page;
  const $ = load(html),
    home = new URL(url);
  const checks = [];
  function check(name, good, observed, why, fix) {
    checks.push({ name, good, observed, why, fix });
  }
  check(
    "Page title",
    !!$("title").text().trim(),
    $("title").text().trim().slice(0, 120) || "Missing",
    "Search results and browser tabs need a recognisable name.",
    "Give each page a short, descriptive title.",
  );
  check(
    "Search description",
    !!$("meta[name=description]").attr("content")?.trim(),
    "Description tag",
    "A missing description gives search engines less context for their snippet.",
    "Summarise this page in a sentence.",
  );
  check(
    "Main heading",
    $("h1").length === 1,
    $("h1").length + " H1 elements",
    "A clear heading helps visitors orient themselves.",
    "Identify the main topic with one H1, followed by ordered subheadings.",
  );
  check(
    "Mobile viewport",
    /width\s*=\s*device-width/i.test(
      $("meta[name=viewport]").attr("content") || "",
    ),
    "Viewport declaration",
    "Without a device-width viewport, phones may shrink the entire layout.",
    "Set width=device-width and test zoom and reflow at 320 pixels.",
  );
  check(
    "Image alternatives",
    !$("img:not([alt])").length,
    $("img:not([alt])").length + " missing alt attributes",
    "People using screen readers may miss visual information.",
    "Describe meaningful images. Use empty alt text for decoration.",
  );
  check(
    "Page language",
    !!$("html").attr("lang"),
    "Document language",
    "Speech software needs the language to pronounce text correctly.",
    "Set the lang attribute on the html element.",
  );
  check(
    "Sharing preview",
    !!$('meta[property="og:image"]').attr("content") &&
      !!$('meta[property="og:title"]').attr("content"),
    "Open Graph title and image",
    "Shared links may appear without an image or title.",
    "Add og:title and an absolute og:image URL.",
  );
  check(
    "Canonical URL",
    !!$("link[rel=canonical]").attr("href"),
    "Preferred URL",
    "Duplicate page addresses can dilute search signals.",
    "Choose the preferred URL and add a canonical link.",
  );
  check(
    "Encrypted connection",
    home.protocol === "https:",
    proxy
      ? "HTTPS via managed proxy, certificate not independently checked"
      : home.protocol === "https:"
        ? "TLS handshake accepted"
        : "HTTP",
    "Traffic sent over HTTP can be read in transit.",
    "Serve the entire page over HTTPS and redirect HTTP.",
  );
  check(
    "Content policy",
    headers.has("content-security-policy") ||
      !!$('meta[http-equiv="Content-Security-Policy" i]').length,
    "Policy declaration only",
    "A browser policy helps constrain unexpected content.",
    "Review necessary sources and test a restrictive Content Security Policy in report-only mode.",
  );
  check(
    "Response delay",
    latency <= 800,
    latency + " ms to headers",
    "A slow first response can delay everything else. Network distance and caches affect this reading.",
    "Compare repeated measurements and check caching, backend work and hosting location.",
  );
  check(
    "HTML size",
    bytes < 250000,
    Math.ceil(bytes / 1024) + " KiB decoded",
    "Large documents take longer to parse on small devices.",
    "Remove unused inline content and compress the response.",
  );
  const links = new Set();
  for (const node of $("a[href]").slice(0, 120)) {
    const raw = $(node).attr("href");
    if (!raw || raw.startsWith("#") || raw.includes("?")) continue;
    try {
      const link = urlOf(new URL(raw, url).href);
      if (
        link.origin === home.origin &&
        link.href !== url &&
        !/(logout|admin|signout|delete|unsubscribe|api\/)/i.test(link.pathname)
      )
        links.add(link.href);
    } catch {}
  }
  return {
    url,
    bytes,
    latency,
    time,
    redirects,
    proxy,
    checks,
    links: [...links].slice(0, 4),
    at: new Date().toISOString(),
  };
}
export async function scan(value, signal) {
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(22000)]);
  const result = inspect(await readPage(value, timeout));
  result.links = await Promise.all(
    result.links.map(async (url) => {
      const status = await readPage(
        url,
        AbortSignal.any([timeout, AbortSignal.timeout(4000)]),
        true,
        new URL(result.url).origin,
      ).catch(() => null);
      if ([404, 410].includes(status))
        result.checks.push({
          name: "Broken link",
          good: false,
          observed: url,
          why: "A missing page interrupts a visit.",
          fix: "Update this link or redirect it to a relevant page.",
        });
      return { url, status };
    }),
  );
  const key = process.env.PAGESPEED_KEY;
  if (key) {
    const psi = new URL(
      "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
    );
    for (const [k, v] of Object.entries({
      url: result.url,
      key,
      strategy: "mobile",
    }))
      psi.searchParams.set(k, v);
    for (const c of ["performance", "accessibility", "seo", "best-practices"])
      psi.searchParams.append("category", c);
    const data = await fetch(psi, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (data?.lighthouseResult?.categories)
      result.lighthouse = Object.fromEntries(
        Object.entries(data.lighthouseResult.categories)
          .filter(([, v]) => Number.isFinite(v.score))
          .map(([k, v]) => [k, Math.round(v.score * 100)]),
      );
  }
  return result;
}
