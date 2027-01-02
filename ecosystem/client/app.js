import { createPlayground } from "./playground.js";
import { timeStudy, compare, planEstimate, bandDemo } from "./insights.js";
const hosted = typeof __STILLE_HOSTED__ !== "undefined" && __STILLE_HOSTED__;
import { controls, updated } from "./settings.js";
import { orbit } from "./orbit.js";
import { marked } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/common";
import { zipSync, strToU8 } from "fflate";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icons = {
  bud: "M13 8C8-1 0 8 7 13s13 5 13 0-5-7-10-4-7 10-2 11 8-4 8-10-6-10-9-5-1 11 6 14",
  flow: "M8 6h7a4 4 0 0 1 0 8H9a2 2 0 1 0 0 4h7M3 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  scan: "M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M2 12h20",
  new: "M12 5v14M5 12h14",
  arrow: "M12 20V4m-7 7 7-7 7 7",
  history: "M4 10a8.5 8.5 0 1 1 1 7M3 5v6h6M12 7v5l3 2",
  attach: "M20 11 11 20a6 6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l9-9",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  settings:
    "M4 7h5m5 0h6M4 17h8m5 0h3M14 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
  layers: "m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  next: "M5 19 19 5M6 5h13v13",
  stop: "M6 6h12v12H6z",
  close: "M5 5l14 14m0-14L5 19",
  copy: "M8 8h12v13H8zM3 16V3h12",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
};
const icon = (n) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  icons[n] +
  '"/></svg>';
all("[data-icon]").forEach((x) => (x.innerHTML = icon(x.dataset.icon)));
const button = (a, title, id = "", css = "") =>
  '<button type="button" class="' +
  css +
  '" data-do="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  title +
  "</button>";
const input = (key, title, type = "text", value = "", props = "required") =>
  "<label>" +
  title +
  "<input " +
  props +
  ' name="' +
  key +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '"></label>';
const check = (key, title, req = false) =>
  '<label><input type="checkbox" name="' +
  key +
  '" ' +
  (req ? "required" : "") +
  "> " +
  title +
  "</label>";
const fields = (f) => Object.fromEntries(new FormData(f));
const money = (n) =>
  new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" }).format(
    n,
  );
const $main = $("main"),
  feed = $("#feed"),
  editor = $("#editor"),
  form = $("#composer"),
  box = $("textarea"),
  dialog = $("#modal"),
  panel = $("#panel"),
  notice = $("#notice");
const links = $("#studio-links");
const distinct = (rows, key) => {
  const seen = new Set();
  return rows.filter(row => {
    const id = row[key];
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};
const spin = orbit($("#environment canvas"));
let mode = "chat",
  state,
  thread,
  attachment,
  abort,
  report,
  selected = [],
  edit,
  signup = false,
  choice,
  model,
  files,
  view = "preview",
  device = "100%",
  tab = "index.html",
  ops,
  queued;
const products = {
  chat: [
    "01　/　BudAI",
    "Imagine it. <em>Build it.</em>",
    "Explore an idea, write code or build your first website.",
    "What are you imagining?",
    ["Plan a game", "Shape an app"],
  ],
  build: [
    "01　/　BudAI Build",
    "Start with <em>an idea.</em>",
    "Describe a website. Watch it take shape, then refine the details.",
    "A Nordic bakery with a quiet editorial layout…",
    ["A bakery in Malmö", "A design portfolio", "A jazz festival"],
  ],
  automate: [
    "01　/　BudAI Automate",
    "Less repetition. <em>More possibilities.</em>",
    "What do you do over and over? Let’s find a simpler way.",
    "Every week I have to…",
    ["Follow up leads", "Sort email", "Connect Discord"],
  ],
  scan: [
    "01　/　BudAI Scan",
    "Discover <em>what’s missing.</em>",
    "A free check of one public page. No account needed.",
    "https://your-website.se",
    ["www.stilledev.se", "stillemaklarna.vercel.app"],
  ],
  quick: [
    "03　/　Quick Fixes",
    "One small <em>fix.</em>",
    "A domain, email or a computer problem. Tell Oliver what you need.",
    "What’s not working?",
    ["Domain & email", "Slow computer", "Backups"],
  ],
  custom: [
    "02　/　Custom Development",
    "Build <em>with Oliver.</em>",
    "Describe any digital project — software, a game, an app or website. We’ll shape a brief together.",
    "What kind of project are you planning?",
    ["Bookings", "Online store", "Portfolio"],
  ],
};
const service = () => ["scan", "automate", "custom", "quick"].includes(mode);
function message(value = "", error = false) {
  notice.textContent = value;
  notice.classList.toggle("error", error);
}
function problem(e) {
  const text =
    e.name === "AbortError" ? "Stopped." : e.message || "Unable to connect.";
  if (dialog.open && $("#error")) $("#error").textContent = text;
  else message(text, true);
}
async function request(action, data = {}, signal) {
  const res = await fetch(hosted ? "/api/conversation?eco="+encodeURIComponent(action) : "/ecosystem/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    if (res.status === 402) plans();
    throw Error(detail.error || "Unable to connect.");
  }
  return action === "ask" ? res : res.json();
}
function modal(title, html, wide = false) {
  panel.innerHTML =
    '<div class="line"><h2 id="modalHeading">' +
    esc(title) +
    '</h2><button data-do="close" aria-label="Close">' +
    icon("close") +
    "</button></div>" +
    html +
    '<p id="error" role="status"></p>';
  dialog.classList.toggle("wide", wide);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
async function sync() {
  state = await request("state");
  if (hosted) $("#notice").setAttribute("aria-live","polite");
  $("#account").textContent = state.guest ? "Sign in" : "Account";
  $("#account").title = state.guest ? "Sign in" : state.tier + " account";
  all('[data-do="ops"]').forEach(el => el.hidden = hosted && !state.owner);
  const m = $("#model");
  m.innerHTML = state.models
    .map(
      (x) =>
        '<option value="' +
        esc(x.key) +
        '">' +
        esc(x.key === "fast" ? "Fast" : x.key) +
        "</option>",
    )
    .join("");
  if (state.models.some((x) => x.key === model)) m.value = model;
  model = m.value;
  meter();
}
const count = n => n.toLocaleString("en-GB");
function wallet() {
  const { remaining, total, reset, rates } = state.credits;
  const date = new Date(reset).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return '<div class="credit-wallet"><div><b>'+count(remaining)+' / '+count(total)+' credits</b>'+
    '<span>'+(state.guest ? "Guest" : esc(state.tier))+' · Resets '+date+' at 00:00 UTC</span></div>'+
    '<progress aria-label="Credits remaining" value="'+remaining+'" max="'+Math.max(1,total)+'"></progress>'+
    '<div><span>Chat reply · '+rates.chat+' credit</span><span>Website draft · '+rates.build+' credits</span></div></div>';
}
function meter() {
  const { remaining, rates } = state.credits;
  const cost = rates[mode];
  const meter = $("#meter");
  meter.textContent = service() ? "Free" : count(remaining)+" credits · "+cost+" per "+(mode==="build"?"draft":"reply");
  meter.toggleAttribute("data-low", !service() && remaining < cost);
  meter.title = "View plans and credits";
  const source = $("#source");
  if (source) source.textContent = state.models.find((x) => x.key === model)?.name || "No model enabled";
}
function resetFile() {
  attachment = null;
  $("#attached").innerHTML = "";
  $("#file").value = "";
}
function change(next, t = null) {
  choice = null;
  if (abort || $(".send").disabled) return;
  if (queued) queued.disconnect();
  dialog.close();
  thread = t;
  mode = next;
  selected = [];
  report = null;
  edit = undefined;
  files = null;
  view = "preview";
  tab = "index.html";
  device = "100%";
  resetFile();
  const active = !!t;
  $main.className = active ? "active" : "";
  $("#intro").hidden = active;
  feed.hidden = !active;
  feed.innerHTML = "";
  editor.hidden = true;
  editor.innerHTML = "";
  $("#report").innerHTML = "";
  form.hidden = false;
  box.value = "";
  box.rows = 2;
  const [k, h, d, placeholder, examples] = products[mode];
  const scanning = mode === "scan" && !active;
  $("#label").textContent = k;
  $("h1").innerHTML = h;
  $("#description").textContent = d;
  box.placeholder = active ? "Ask a follow-up…" : placeholder;
  $("#suggest").classList.toggle("starters", !active && (mode==="quick" || mode==="custom"));
  $("#suggest").innerHTML = active
    ? ""
    : examples
        .map((v, i) => button("example", icon(["flow","code","bud"][i] || "next") + esc(v), i))
        .join("");
  if (!active && mode==="chat") $("#suggest").insertAdjacentHTML("afterbegin",button("prompt",icon("settings")+"Shape my prompt","","clock")+button("start-project",icon("layers")+"Start a project"));
  if (!active && mode==="build") $("#suggest").insertAdjacentHTML("afterbegin",button("demo",icon("bud")+"Try a live example","","clock"));
  if (!active && mode==="automate") $("#suggest").insertAdjacentHTML("afterbegin",button("clock",icon("next")+"Estimate time saved","","clock"));
  if (!active && ["build","custom"].includes(mode)) $("#suggest").insertAdjacentHTML("beforeend",button("host",icon("next")+"Hosting · HostHuset"));
  $("#extra").innerHTML = scanning
    ? check(
        "permission",
        "I own this page or have permission to check it.",
        true,
      )
    : "";
  $(".attach").hidden = service();
  $("#model").hidden = scanning || state.models.length < 2;
  $("#extra").hidden = false;
  document.body.dataset.tool = mode;
  for (const control of links.querySelectorAll("[data-go]")) {
    if (control.dataset.go === (mode==="build" ? "chat" : mode)) control.setAttribute("aria-current","page");
    else control.removeAttribute("aria-current");
  }
  all(".workspace-nav button[data-go]").forEach((x) =>
    x.setAttribute(
      "aria-pressed",
      x.dataset.go === mode,
    ),
  );
  if (active) {
    drawThread();
    if (t.mode === "build" && t.versions.length)
      showFiles(t.versions.at(-1).files);
  }
  spin(mode, !active);
  meter();
  message(
    scanning && state.proxy
      ? "Private preview · Stilledev, StilleMäklarna, HostHuset or example.com"
      : service()
        ? "Leave passwords and personal data out of chat."
        : "",
  );
  history.replaceState(null, "", "/ecosystem/?mode=" + mode);
  document.title = mode==="chat" ? "BudAI — Stilledev" : mode==="build" ? "Build — BudAI" : k.split("　").at(-1) + " — Stilledev";
  window.dispatchEvent(new Event("stilledev-project-change"));
}
function markdown(target, text) {
  target.innerHTML = DOMPurify.sanitize(marked.parse(text), {
    ALLOWED_TAGS: [
      "p",
      "strong",
      "em",
      "pre",
      "code",
      "ol",
      "ul",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "blockquote",
      "hr",
      "br",
      "table",
      "tr",
      "th",
      "td",
      "tbody",
      "thead",
    ],
    ALLOWED_ATTR: [],
  });
  target.querySelectorAll("pre code").forEach((el) => {
    el.innerHTML = hljs.highlightAuto(el.textContent.slice(0, 20000), [
      "javascript",
      "css",
      "xml",
      "python",
      "typescript",
      "json",
      "sql",
    ]).value;
  });
}
function drawThread() {
  feed.innerHTML =
    '<div class="line"><small>' +
    esc(thread.title) +
    '</small><div class="row">' +
    button("new", "New +") +
    button("download", "Export chat") +
    "</div></div>";
  thread.messages.forEach((v, i) => {
    const div = document.createElement("article");
    div.className = "message " + v.role;
    div.innerHTML =
      '<div class="meta">' +
      (v.role === "user" ? "You" : "BudAI") +
      '</div><div class="body"></div><div class="row">' +
      button("copy", "Copy", i) +
      (v.role === "user"
        ? button("edit", "Edit", i)
        : i === thread.messages.length - 1
          ? button("regen", "Regenerate", i - 1)
          : "") +
      "</div>";
    if (v.role === "user") div.querySelector(".body").textContent = v.content;
    else markdown(div.querySelector(".body"), v.content);
    feed.append(div);
  });
  $("#extra").innerHTML =
    (service()
      ? button("request", "Review enquiry " + icon("next"), "", "outline")
      : "") +
    (mode === "build"
      ? button("show", "View site " + icon("next"), "", "outline")
      : "") +
    (mode === "custom" ||
    (mode === "automate" &&
      /host|server|bot|vps|discord|minecraft|fivem/i.test(
        thread.messages.map((m) => m.content).join(" "),
      )) ||
    (mode === "scan" && thread.report?.latency > 800)
      ? button("host", "Optional hosting")
      : "");
  feed.scrollTop = feed.scrollHeight;
}
async function ask(prompt) {
  if (Date.parse(state.credits.reset) <= Date.now()) await sync();
  if (!model) throw Error("No AI model is configured.");
  if (
    !service() &&
    state.credits.remaining < state.credits.rates[mode]
  )
    return plans();
  const current = thread;
  abort = new AbortController();
  $main.className = "active";
  $("#intro").hidden = true;
  feed.hidden = false;
  spin(mode, false);
  $("#suggest").innerHTML = "";
  $("#extra").innerHTML = "";
  $("#report").innerHTML = "";
  $("#model").hidden = state.models.length < 2;
  const outgoing = document.createElement("div");
  outgoing.className = "message user";
  outgoing.textContent = prompt;
  const reply = document.createElement("article");
  reply.className = "message";
  reply.innerHTML =
    '<div class="meta">BudAI</div><div class="body busy"></div>';
  feed.append(outgoing, reply);
  const output = reply.querySelector(".body");
  output.textContent =
    mode === "build"
      ? "Designing your page and writing its source…"
      : mode === "scan" ? "Reading your findings…" : mode === "automate" ? "Tracing the steps…" : "Thinking…";
  feed.scrollTop = feed.scrollHeight;
  box.value = "";
  box.disabled = true;
  message("");
  $(".send").innerHTML = icon("stop");
  $(".send").ariaLabel = "Stop";
  let received,
    answer = "";
  try {
    const res = await request(
      "ask",
      {
        id: thread?.id,
        mode,
        prompt,
        attachment,
        edit,
        report: report?.id,
        selected,
        model,
      },
      abort.signal,
    );
    let buffer = "";
    for await (const part of res.body.pipeThrough(new TextDecoderStream())) {
      const lines = (buffer + part).split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        const packet = JSON.parse(line);
        if (packet.using) message("BudAI is trying again…");
        if (packet.error) throw Error(packet.error);
        if (packet.text) {
          answer += packet.text;
          output.classList.remove("busy");
          output.textContent = answer;
          feed.scrollTop = feed.scrollHeight;
        }
        if (packet.thread) received = packet.thread;
      }
    }
    if (!received) throw Error("Answer incomplete. Try again.");
  } finally {
    abort = null;
    box.disabled = false;
    $(".send").innerHTML = icon("arrow");
    $(".send").ariaLabel = "Send";
    if (received) {
      thread = received;
      edit = undefined;
      resetFile();
      drawThread();
      if (mode === "build") showFiles(thread.versions.at(-1).files);
      box.placeholder = "Ask a follow-up…";
    } else {
      outgoing.remove();
      reply.remove();
      box.value = prompt;
      if (mode === "scan" && report && !current) showReport();
      else if (current) drawThread();
      else {
        $("#intro").hidden = false;
        feed.hidden = true;
        $main.className = "";
        spin(mode, true);
      }
    }
    await sync();
  }
}
async function scan() {
  if (!$("[name=permission]")?.checked)
    throw Error("Please confirm permission first.");
  const url = box.value.trim();
  $(".send").disabled = true;
  box.disabled = true;
  message("Reading the document, checking metadata and sampling links…");
  try {
    report = await request("report", { url, permission: true });
    showReport();
  } finally {
    $(".send").disabled = false;
    box.disabled = false;
  }
}
function showReport() {
  const r = report.report;
  $main.className = "results active";
  spin("scan", false);
  $("#intro").hidden = feed.hidden = form.hidden = true;
  $("#extra").innerHTML = "";
  $("#suggest").innerHTML = "";
  $("#report").innerHTML =
    '<div class="line"><small>Website check</small>' +
    button("new", "New scan +") +
    "</div><h2>" +
    esc(new URL(r.url).hostname) +
    "</h2><p>" +
    esc(r.url) +
    '</p><div class="cards">' +
    [
      [r.latency + " ms", "Time to headers"],
      [r.time + " ms", "HTML received"],
      [Math.round(r.bytes / 1024) + " KiB", "Decoded HTML"],
    ]
      .map(
        ([value, label]) =>
          '<div class="card"><small>' +
          label +
          "</small><strong>" +
          value +
          "</strong></div>",
      )
      .join("") +
    '</div><div class="signal"></div><p>One server observation, '  +
    new Date(r.at).toLocaleString() +
    ". These timings exclude rendering, scripts and images. " +
    (r.proxy ? "Measured through a managed proxy. " : "") +
    "This is a passive check of the initial HTML. It cannot certify usability, security or search rankings.</p>" +
    (r.lighthouse
      ? "<p>Mobile Lighthouse · " +
        esc(
          Object.entries(r.lighthouse)
            .map(([k, v]) => k + " " + v)
            .join(" / "),
        ) +
        "</p>"
      : "<p>Mobile Lighthouse scores unavailable. Viewport markup alone cannot confirm responsive layout.</p>") +
    "<h3>Choose what you’d like to improve</h3>" +
    r.checks
      .map((c, i) =>
        !c.good
          ? '<div class="check">' +
            check("issue", esc(c.name)).replace(
              'type="checkbox"',
              'type="checkbox" value="' + i + '"',
            ) +
            "<details><summary>" +
            esc(c.observed) +
            "</summary><p>" +
            esc(c.why) +
            "</p><p>" +
            esc(c.fix) +
            "</p></details></div>"
          : "",
      )
      .join("") +
    "<details><summary>Checks passed · " +
    r.checks.filter((c) => c.good).length +
    "</summary>" +
    r.checks
      .filter((c) => c.good)
      .map((c) => "<p>" + esc(c.name) + " · " + esc(c.observed) + "</p>")
      .join("") +
    "</details><details><summary>Same-site link sample · " +
    r.links.length +
    "</summary>" +
    r.links
      .map(
        (l) =>
          "<p>" + esc(l.status || "Not verified") + " · " + esc(l.url) + "</p>",
      )
      .join("") +
    "</details>" +
    '<div class="line">' +
    button("discuss", "Let’s improve my website " + icon("next"), "", "pill") +
    button("report", "Download report") +
    "</div><p>Optional personal quotation. No charge for this report. Your selection goes to BudAI first.</p>" +
    (r.latency > 800 ? button("host", "Explore hosting options") : "");
  compare($("#report .signal"),r,url=>{change("scan");box.value=url;box.focus()});
  message("");
  $("#workspace").scrollTop = 0;
}
function download(name, data, type = "text/plain") {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
function showFiles(source) {
  files = { ...source };
  $main.classList.add("split");
  $main.classList.remove("showchat");
  editor.hidden = false;
  renderEditor();
}
function isolatedFrame(files) {
  const frame = document.createElement("iframe");
  frame.title = "Isolated website preview";
  frame.setAttribute("sandbox", "");
  frame.referrerPolicy = "no-referrer";
  const html = DOMPurify.sanitize(files["index.html"], {
    ALLOWED_TAGS: [
      "main",
      "section",
      "article",
      "aside",
      "footer",
      "header",
      "span",
      "strong",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "nav",
      "p",
      "em",
      "div",
      "i",
      "b",
      "a",
      "ul",
      "li",
      "ol",
      "br",
      "hr",
      "small",
      "details",
      "summary",
      "button",
    ],
    ALLOWED_ATTR: ["class", "id", "aria-label", "href"],
  });
  const css = files["style.css"].replaceAll("<", "\\3c ");
  frame.srcdoc =
    "<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'\"><meta name=\"viewport\" content=\"width=device-width\"><style>" +
    css +
    "</style>" +
    html.replace(/ href="(?!#[a-zA-Z0-9_-]*")[^"]*"/gi, "");
  return frame;
}
function renderEditor() {
  const previous = thread.versions.at(-2);
  if (!previous && view==="compare") view="preview";
  const options = thread.versions
    .map((v, i) => '<option value="' + v.id + '">v' + (i + 1) + "</option>")
    .reverse()
    .join("");
  editor.innerHTML =
    '<div class="toolbar"><div class="row">' +
    button("backchat", "Chat", "", "mobile") +
    button("view", "Preview", "preview") +
    button("view", "Files", "code") +
    (previous ? button("view","Compare","compare") : "") +
    '</div><div class="row">' +
    (view !== "code"
      ? ["Desktop", "Tablet", "Phone"]
          .map((v, i) => button("size", v, ["100%", "768px", "390px"][i]))
          .join("")
      : Object.keys(files)
          .map((k) => button("file", k, k))
          .join("")) +
    '</div></div><div class="surface"></div><div class="toolbar"><div class="row"><select id="version" aria-label="Version">' +
    options +
    "</select>" +
    button("restore", "Restore") +
    button("save", "Save") +
    "</div>" +
    button("zip", "Download ZIP " + icon("download")) +
    '</div><div class="toolbar hosting">' +
    button("host", "HostHuset "+icon("next")) +
    "Optional hosting</div>";
  all("#editor [data-id]").forEach((b) =>
    b.setAttribute("aria-pressed", [tab, device, view].includes(b.dataset.id)),
  );
  if (view === "code") {
    const code = document.createElement("textarea");
    code.id = "code";
    code.value = files[tab];
    code.ariaLabel = tab;
    code.spellcheck = false;
    code.oninput = () => {
      files[tab] = code.value;
    };
    $(".surface").append(code);
    return;
  }
  const frame=isolatedFrame(files), surface=$(".surface");
  const frames=[frame];
  surface.append(frame);
  if(view==="compare"){
    const before=isolatedFrame(previous.files);
    before.title="Previous version";
    frames.push(before);
    surface.classList.add("comparing");
    const divider=document.createElement("div");
    divider.className="divider";
    surface.append(before,divider);
    const control=document.createElement("label");
    control.className="compare-slider";
    control.innerHTML='v'+(thread.versions.length-1)+'<input type="range" min="0" max="100" value="50" aria-label="Reveal previous version">Current';
    const slider=control.querySelector("input");
    slider.oninput=()=>{
      before.style.clipPath="inset(0 "+(100-Number(slider.value))+"% 0 0)";
      divider.style.left="calc(50% + "+((Number(slider.value)/100-.5)*frame.getBoundingClientRect().width)+"px)";
    };
    slider.oninput();
    surface.before(control);
  }
  if (queued) queued.disconnect();
  const observer = (queued = new ResizeObserver(([entry]) => {
    if (!frame.isConnected) return observer.disconnect();
    const w = device === "100%" ? 1280 : parseInt(device),
      scale = Math.min(1, entry.contentRect.width / w);
    for (const preview of frames) preview.style.cssText =
      "width:" +
      w +
      "px;height:" +
      Math.round(entry.contentRect.height / scale) +
      "px;transform-origin:top center;transform:scale(" +
      scale +
      ");position:absolute;top:0";
    if(view==="compare")$(".compare-slider input")?.oninput();
  }));
  observer.observe($(".surface"));
}
// Each plan has its own wire sculpture. All four render as lightweight SVG paths.
function planShape(index){
  const paths=Array.from({length:18},(_,j)=>{
    const a=j/17, angle=(a-.5)*[62,148,220,292][index];
    const x=58+(a-.5)*[22,12,30,8][index],y=42+Math.sin(a*Math.PI*2)*[0,6,9,0][index];
    return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+(15+index*2)+'" ry="'+(33-3*Math.cos(a*6.28))+'" transform="rotate('+angle+' 58 42)" opacity="'+(.25+.7*a)+'"/>';
  }).join("");
  return '<svg class="plan-object" aria-hidden="true" viewBox="0 0 116 84" fill="none" stroke="currentColor">'+paths+'</svg>';
}
function startProject(){
  const paths=[
    ["custom","A website or app","Design and development"],
    ["automate","A recurring task","Simplify a recurring task"],
    ["quick","A quick fix","Domains, email or devices"],
    ["chat","Explore an idea","Think it through with BudAI"]
  ];
  modal("What’s on your mind?",
    '<form data-form="project" class="project-start"><div class="project-paths">'+
    paths.map(([id,title,sub],i)=>'<label><input type="radio" name="route" value="'+id+'" '+(i===0?"checked":"")+'>'+
      planShape(i)+'<span>'+title+'<small>'+sub+'</small></span></label>').join("")+
      '</div><label for="project-note">In a sentence, what would you like to change?</label>'+
      '<textarea id="project-note" name="note" rows="3" maxlength="800" placeholder="I’d like to take bookings from my phone."></textarea>'+
      '<p>BudAI will help you shape the brief. You can edit it before sending.</p>'+
      '<button class="pill">Prepare my draft '+icon("next")+'</button></form>');
  const samples={custom:"I’d like to take bookings from my phone.",automate:"I copy order details from emails into a spreadsheet every morning.",quick:"My domain works, but I’m not receiving emails.",chat:"I have an idea for a local food guide."};
  $(".project-start").onchange=()=>{$("#project-note").placeholder=samples[fields($(".project-start")).route]};
}
function suggestPlan(estimate){
  const dial=$("#draftCount"), n=Number(dial.value);
  const pick=estimate ? estimate.match : Object.keys(state.plans).find(k=>state.plans[k].credits>=n);
  $("#draftChoice").textContent=count(estimate?.credits ?? n)+" credits · "+(pick || "Ask for a quote");
  dial.style.setProperty("--fill",100*n/Number(dial.max)+"%");
  all("[data-plan]").forEach(card=>card.toggleAttribute("data-match",card.dataset.plan===pick));
}
function plans(period = "month") {
  choice="";
  const annual=period==="year", max=Math.max(...Object.values(state.plans).map(p=>p.credits));
  modal("Find your plan",
    wallet()+'<div class="plan-tuner"><div><label for="draftCount">Monthly credit budget</label>'+
    '<output id="draftChoice" for="draftCount" aria-live="polite"></output></div>'+
    '<input type="range" min="0" max="'+max+'" id="draftCount" value="'+Math.min(max,Math.max(1,state.credits.used+state.credits.rates.build))+'"/></div>'+
    '<details class="plan-estimate"><summary>Estimate credits by activity</summary><div>'+
    '<label>Chat replies per month<input type="number" id="chat-count" min="0" max="99999" value="0" inputmode="numeric"></label>'+
    '<label>Website drafts per month<input type="number" id="build-count" min="0" max="99999" value="0" inputmode="numeric"></label>'+
    '<output aria-live="polite" for="chat-count build-count"></output></div></details>'+
    (state.plans.Plus.annual || state.plans.Pro.annual
      ? '<div class="row">'+button("period","Monthly","month",annual?"":"outline")+
      button("period","Annual","year",annual?"outline":"")+'</div>':"")+
    '<div class="cards plan-options">'+
    Object.entries(state.plans).map(([name,p],i)=>{
      const price=annual?p.annual:p.price;
      const title=["Explore an idea","Build a first version","Iterate on projects","Plan with Oliver"][i];
      const features=[(p.context/1000).toLocaleString("en")+"k characters of context",p.save&&"Save versions",p.export&&"Export code",p.files&&"Upload files"].filter(Boolean);
      const hasTest=state.sandbox&&state.sandbox.status!=="canceled";
      const label=state.live?"Review plan":state.payments&&(!hosted||!annual)?"Test checkout":"Compare with Free";
      const cta=name==="Business"?button("quote","Request a quote","","plan-contact"):
        hasTest?button("account","Manage test","","outline"):
        state.billing?.subscription?button("portal","Manage subscription","","outline"):
        name===state.tier?button(state.guest?"register":"close",state.guest?"Create account":"Current plan","","outline"):
        name==="Free"?button("portal","Manage plan"):
        price?button("buy",label,name+":"+period,"pill"):"<small>Not offered yet</small>";
      return '<div class="card" data-plan="'+name+'"><div class="plan-label">'+name+'<span>Best fit</span></div>'+planShape(i)+
        '<strong>'+(price===null?"Let’s talk":price+' kr <small>/ '+(annual?'year':'month')+'</small>')+'</strong>'+
        '<div class="plan-credit">'+count(p.credits)+' credits / month</div><div class="plan-use">'+title+'</div><ul>'+features.map(f=>'<li>'+f+'</li>').join("")+'</ul>'+cta+'</div>';
    }).join("")+'</div><p>'+(state.live?"Personal plans renew monthly until cancelled. Companies receive individual quotes.":state.payments?"Sandbox only. No real money is charged.":"Free is available today. Paid plans show example prices in SEK.")+
    ' Account credits reset on the first of each month (UTC). Unused credits do not roll over. <a href="/legal/purchase">Purchase terms</a></p>',true);
  const dial=$("#draftCount"), replies=$("#chat-count"), drafts=$("#build-count");
  const result=$(".plan-estimate output");
  $(".plan-estimate").oninput=()=>{
    if (!replies.validity.valid || !drafts.validity.valid) {
      $("#draftChoice").textContent="Check your entries";
      all("[data-plan]").forEach(card=>card.removeAttribute("data-match"));
      result.textContent="Use whole numbers from 0 to 99,999.";
      return;
    }
    const estimate=planEstimate(state.plans,state.credits.rates,+replies.value,+drafts.value);
    dial.value=Math.min(max,estimate.credits);
    suggestPlan(estimate);
    const spare=estimate.match && state.plans[estimate.match].credits-estimate.credits;
    result.textContent=estimate.match ? estimate.match+" · "+count(spare)+" credits left" : "Above the listed plans. Request a quote.";
  };
  dial.oninput=()=>{
    replies.value=drafts.value="0";
    result.textContent="";
    suggestPlan();
  };
  suggestPlan();
}
function sandboxReceipt(pending=false){
  const sub=state.sandbox;
  if(!sub&&!pending)return "";
  const status=sub?.status||"pending";
  const labels={active:"Paid in test mode",failed:"Payment failed",refunded:"Refund recorded",canceled:"Subscription cancelled",pending:"Waiting for Stripe confirmation",expired:"Test period ended"};
  return '<div class="test-receipt" role="status"><small>Stripe sandbox'+(sub?' · BudAI '+esc(sub.tier):'')+'</small><strong>'+esc(labels[status])+'</strong>'+
    (sub?.end?'<p>'+(sub.cancels?"Ends ":"Renews ")+new Date(sub.end).toLocaleDateString("en-GB",{dateStyle:"medium"})+'</p>':'')+
    (sub?'<a target="_blank" rel="noopener noreferrer" href="https://dashboard.stripe.com/test/subscriptions/'+encodeURIComponent(sub.sub)+'">Manage in Stripe ↗</a>':'')+
    button("refresh-billing","Refresh status","","outline")+'</div>';
}
function billingStatus(pending){
  if(state.sandbox || (hosted && state.payments && !state.live && pending && !state.billing)) return sandboxReceipt(pending);
  const b=state.billing;
  if(!b && !pending)return "<p>No subscription</p>";
  const labels={pending:"Waiting for a verified payment",canceled:"Subscription cancelled",review:"Payment under review",incomplete:"Waiting for payment",incomplete_expired:"Checkout expired",past_due:"Payment overdue",unpaid:"Payment required",paused:"Subscription paused"};
  const active=b?.status==="active"&&b.end>Date.now()&&b.tier!=="Free";
  const title=active?"BudAI "+esc(b.tier):pending&&!b?.subscription?"Waiting for Stripe confirmation":labels[b?.status]||"Checking your payment";
  const date=active?new Date(b.end).toLocaleDateString("en-GB",{dateStyle:"medium"}):"";
  return '<div class="test-receipt" role="status"><small>Subscription</small><strong>'+title+"</strong>"+
    (active?"<p>"+(b.cancels?"Access ends "+date:money(b.amount)+" · Renews "+date)+"</p>":"")+
    (b?.status==="review"?'<a href="mailto:info@stilledev.se">Contact Stilledev</a>':"")+
    button("refresh-billing","Refresh status","","outline")+"</div>";
}
function account(register = false, pending=false) {
  signup = register;
  if (!state.guest)
    return modal(
      "Your account",
      "<p>" +
        esc(state.email) +
        " · BudAI " +
        esc(state.tier) +
        "</p>" +
        wallet() + billingStatus(pending) +
        (state.billing
          ? button("portal", "Manage billing ↗", "", "outline")
          : "") +
        state.invoices.filter(x=>typeof x.url==="string"&&x.url.startsWith("https://invoice.stripe.com/"))
          .map(
            (x) =>
              '<a href="' +
              esc(x.url) +
              '" target="_blank" rel="noopener noreferrer">Invoice · ' +
              money(x.paid / 100) +
              " ↗</a>",
          )
          .join("") +
        '<div class="row">' +
        button("plans", "View plans") +
        button("logout", "Sign out") +
        button("remove", "Delete account") +
        "</div>",
    );
  const last = panel.querySelector("form[data-form=identity] input[name=email]")?.value||"";
  const googleIcon='<svg class="google-g" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285f4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 01-1.8 2.71v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z"/><path fill="#34a853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26a5.4 5.4 0 01-8.04-2.84H1v2.33A9 9 0 009 18z"/><path fill="#fbbc05" d="M4.01 10.72a5.41 5.41 0 010-3.44V4.95H1a9 9 0 000 8.1z"/><path fill="#ea4335" d="M9 3.58a4.87 4.87 0 013.44 1.35l2.58-2.58A8.63 8.63 0 009 0a9 9 0 00-8 4.95l3.01 2.33A5.36 5.36 0 019 3.58z"/></svg>';
  modal(register ? "Create your account" : "Welcome back",
    '<div class="auth"><button type="button" class="google" data-do="google" '+
    (state.google ? '' : 'disabled aria-describedby="google-note"')+'>'+googleIcon+'Continue with Google</button>'+
    (state.google ? '' : '<small id="google-note">Google sign-in is unavailable. Use email below.</small>')+
    '<div class="or">or</div><form data-form="identity">'+
    input("email","Email address","email",last,'required maxlength="254" autocomplete="username" autocapitalize="none" placeholder="you@example.com"')+
    '<div class="pass-field">'+input("password","Password","password","",
      'required minlength="12" maxlength="180" placeholder="At least 12 characters" autocomplete="'+(register?"new-password":"current-password")+'"')+
    '<button type="button" class="reveal" data-do="reveal" aria-label="Show password" aria-pressed="false">Show</button></div>'+
    '<button class="pill">'+(register?"Sign up with email":"Sign in with email")+'</button></form>'+
    '<div class="switch">'+(register?'Already have an account?':'New to BudAI?')+
    button(register?"account":"register",register?"Sign in":"Sign up")+'</div>'+
    '<small>'+(register?'Creating an account saves your guest chats. Email verification and password recovery are unavailable. ':'')+
    '<a href="/legal/terms" target="_blank" rel="noopener">Terms</a> · <a href="/legal/privacy" target="_blank" rel="noopener">Privacy</a></small></div>');
  panel.querySelector("input[name=email]").focus({preventScroll:true});
}
function review() {
  modal(
    "Review your request",
    "<p>Oliver receives the following conversation and details only when you submit. " + (hosted ? "It will be saved in the Stilledev inbox." : "This preview stores a test request locally. Nothing is emailed.") + "</p><details><summary>Conversation" +
      (thread.report ? " & complete scan report" : "") +
      '</summary><div class="letter">' +
      esc(thread.messages.map((m) => m.role + " — " + m.content).join("\n\n")) +
      (thread.report
        ? "\n" +
          esc(
            JSON.stringify(
              { report: thread.report, selected: thread.selected },
              null,
              2,
            ),
          )
        : "") +
      "</div></details>" +
      '<form data-form="submit">' +
      input(
        "name",
        "Name",
        "text",
        "",
        'required minlength="2" maxlength="100"',
      ) +
      input("email", "Reply email", "email", state.email || "") +
      '<label>Desired result<textarea name="goal" maxlength="1600" required>' +
      esc(thread.selected?.join(", ") || thread.messages[0].content) +
      "</textarea></label>" +
      input(
        "tools",
        "Existing tools or system",
        "text",
        thread.report?.url || "",
      ) +
      input("timing", "Timing or constraints") +
      (mode === "custom" ||
      (mode === "automate" &&
        /vps|host|server|bot/i.test(
          thread.messages.map((m) => m.content).join(" "),
        ))
        ? check("hosting", "Include an optional hosting discussion.")
        : "") +
      check(
        "consent",
        "I agree to share these details, the conversation, AI summary and any attached scan report with Stilledev for a personal quotation.",
        true,
      ) +
      '<button class="pill">' + (hosted ? "Send enquiry " : "Submit test enquiry ") +
      icon("next") +
      "</button></form>",
  );
}
function hosting() {
  const p = state.partner,
    text =
      mode === "automate"
        ? "A VPS can keep a bot or scheduled task running when your computer is off."
        : mode === "scan"
          ? "One slow response cannot identify the cause. Check caching and backend work before considering a hosting move."
          : "Web hosting can serve an exported site and handle a domain and email.";
  modal(
    "Stilledev × HostHuset",
    '<img class="hosting-art" src="/oliver-profile/studio/relay.svg" alt=""><p>' +
      text +
      "</p><p>Stilledev develops the software. HostHuset is our Swedish infrastructure partner. You can choose any host. Stilledev may receive a commission on eligible referrals. No subscription starts here.</p>" +
      (mode === "custom" && p.hosting
        ? "<p>Eligible custom website clients may qualify for three months of web hosting. HostHuset would bill you directly afterwards only on agreed terms. These arrangements do not earn Stilledev commission.</p>"
        : "") +
      (p.code
        ? button(
            "coupon",
            "Copy " + esc(p.code) + " · " + p.discount + "%",
            "",
            "outline",
          )
        : "") +
      '<a class="outline" id="hostlink" rel="noopener noreferrer" target="_blank" href="https://hosthuset.se/' +
      (mode === "automate"
        ? /minecraft|fivem/i.test(JSON.stringify(thread))
          ? "spelservrar.php"
          : "vps.php"
        : "webbhotell.php") +
      '">View HostHuset ↗</a><p>The provider confirms price, renewal and cancellation terms. No project data is transferred. We record an aggregate click.</p>',
  );
  $("#hostlink").onclick = () => request("click").catch(() => {});
}
// Keep each blank workspace's unsent text in this tab only. Never transfer
// files, permissions or conversation replies between workspaces.
const drafts = new Map();
function switchTool(next) {
  if (!state || abort || $(".send").disabled || !Object.hasOwn(products,next)) return;
  if (next === mode && !thread) { dialog.close(); box.focus(); return; }
  if (!thread) {
    if (box.value) drafts.set(mode, box.value);
    else drafts.delete(mode);
  }
  if (mode !== next && new URLSearchParams(location.search).get("mode") !== next) {
    history.pushState(null, "", "/ecosystem/?mode=" + next);
    if (!window.navigation) window.dispatchEvent(new Event("route-change"));
  }
  change(next);
  box.value = drafts.get(next) || "";
  drafts.delete(next);
  box.dispatchEvent(new Event("input"));
  workspace.scrollTop = 0;
}

const playgroundRoute = () => location.hash.match(/^#playground(?:=(orbit|dune|summit))?$/);
window.addEventListener("popstate", () => {
  const next = new URLSearchParams(location.search).get("mode");
  if (!state || !Object.hasOwn(products,next)) return;
  if (abort || $(".send").disabled) {
    history.replaceState(null, "", "/ecosystem/?mode=" + mode);
    return;
  }
  const kit = playgroundRoute();
  if (kit && next===mode) {
    history.replaceState(null, "", "/ecosystem/?mode=" + mode);
    openPlayground(kit[1]);
    return;
  }
  switchTool(next);
});

let lastDesignPrompt;
const openPlayground = createPlayground({
  dialog, modal, isolatedFrame, download,
  downloadZip(source, label) {
    const bytes = Object.fromEntries(Object.entries(source).map(([name,value]) => [name, strToU8(value)]));
    download("BudAI-" + label + ".zip", zipSync(bytes), "application/zip");
  },
  prepare(prompt) {
    if (!state || abort || $(".send").disabled) return problem(Error("Wait for BudAI to be ready."));
    if (mode !== "build" && (attachment || (thread && box.value))) {
      return problem(Error("Finish your current message or remove its attachment first."));
    }
    const previous = mode === "build" ? box.value : drafts.get("build") || "";
    // Only replace an intact, unsent Playground block. Keep manual edits.
    const text = previous.includes(prompt) ? previous :
      lastDesignPrompt && previous.includes(lastDesignPrompt)
        ? previous.replace(lastDesignPrompt, () => prompt)
        : [previous, prompt].filter(Boolean).join("\n");
    if (text.length > box.maxLength) return problem(Error("Shorten your existing Build draft first."));
    if (mode !== "build") switchTool("build");
    dialog.close();
    if (thread) $main.classList.add("showchat");
    lastDesignPrompt = prompt;
    box.value = text;
    box.dispatchEvent(new Event("input"));
    box.focus();
    message("Draft ready. Review your prompt before sending.");
  },
});

function historyList() {
  modal(
    "Conversations",
    '<input type="search" id="searchHistory" placeholder="Search by title or tool" aria-label="Search conversations"><div id="matches"></div>',
  );
  const items = distinct(state.history,"id");
  function filterHistory() {
    const query = $("#searchHistory").value.trim().toLowerCase();
    $("#matches").innerHTML = items
        .filter(x => [x.title, x.mode || "BudAI"].join(" ").toLowerCase().includes(query))
        .map(
          (v) =>
            '<div class="listitem">' +
            button("read", '<span><small>'+esc(v.mode || "BudAI")+(v.at ? " · "+esc(new Date(v.at).toLocaleDateString("en-GB")):"")+'</small>'+esc(v.title)+'</span>', v.id) +
            button("rename", "Rename", v.id) +
            button("delete", "Delete", v.id) +
            "</div>",
        )
        .join("") || (items.length ? "<p>No matching conversations.</p>" : "<p>No conversations yet.</p>");
  }
  $("#searchHistory").hidden = !items.length;
  $("#searchHistory").oninput = filterHistory;
  filterHistory();
}
function businessQuote(){
  modal("Request a quote",
    '<p>Tell Oliver what your company needs. Your quote will include scope, price and any applicable VAT.</p>'+
    '<form data-form="quote">'+input("company","Company","text","","required maxlength=90 autocomplete=organization")+
    '<label>What should BudAI help your team do?<textarea name="scope" required rows="3" maxlength="700" placeholder="We want to turn incoming requests into project briefs."></textarea></label>'+
    input("team","Number of people (optional)","number","","min=1 max=100000")+
    '<button class="pill">Prepare email '+icon("next")+'</button></form><p>You can review the request before sending. No order is placed.</p>');
}
function checkoutReview() {
  const [tier, period] = choice.split(":");
  const p = state.plans[tier];
  if (!state.payments || (hosted && period!=="month")) {
    const base=state.plans.Free;
    return modal("Free and "+tier, '<p>Monthly allowances for a registered account.</p><div class="compare-plan">'+
      [["Credits",base.credits,p.credits],["Saved versions",base.save,p.save],["File uploads",base.files,p.files],["ZIP export",base.export,p.export]].map(([key,l,r],i)=>
        (i===0?'<div><b>Per month</b><b>Free</b><b>'+tier+'</b></div>':"")+
        '<div><span>'+key+'</span>'+[l,r].map(v=>'<span>'+(typeof v==="boolean"?(v?"Yes":"No"):esc(v))+'</span>').join("")+'</div>').join("")+
      '</div><p>'+tier+' is not available for purchase yet. You can continue on Free.</p>'+
      button("plans","All plans")+button("close","Return to BudAI","","pill"));
  }
  if(state.live){
    return modal("BudAI "+tier,
      '<div class="test-receipt"><small>Personal subscription</small><strong>'+money(p.price)+' / month</strong>'+
      '<p>'+(state.tax==="inclusive"?"VAT included.":"Exempt from VAT.")+' '+count(p.credits)+' credits per month.</p></div>'+
      (state.guest ? button("register","Create account or sign in","","pill"):
      '<form data-form="pay"><p>Pay '+money(p.price)+' today and every month until you cancel. Cancel in your account to stop the next renewal. You keep access through the paid period. <a href="/legal/purchase" target="_blank" rel="noopener">Purchase terms</a></p>'+
      check("personal","I am buying as a private individual.",true)+check("renew","I accept the purchase terms and monthly renewal.",true)+
      '<button class="pill">Continue to Stripe '+icon("next")+'</button></form>')+
      button("quote","Buying for a company? Request a quote"));
  }
  modal("Review BudAI "+tier,
    '<div class="test-receipt"><small>Stripe sandbox · '+(period==="month"?"Monthly":"Annual")+'</small>'+
      '<strong>'+money(period==="month"?p.price:p.annual)+' / '+period+'</strong>'+
      '<p>'+count(p.credits)+' credits each month. No VAT is added. No real money changes hands.</p></div>'+
      (state.guest?button("register","Create account or sign in","","pill"):
        '<form data-form="pay">'+
        (hosted?'':'<details><summary>Partner reference</summary>'+input("ref","Reference","text","","maxlength=28")+'</details>')+
        '<p>The test subscription renews every '+period+' until cancelled. Manage it from your BudAI account. <a href="/legal/purchase" target="_blank" rel="noopener">Purchase terms</a></p>'+
        check("renew","I agree to the recurring test subscription.",true)+
        '<button class="pill">Continue to Stripe ↗</button></form>')+
        button("plans","Back to plans","","outline"));
}
function admin(data = ops, page = "overview") {
  // Keep distinct requests from the same person. Only a repeated record ID
  // is a duplicate, and no underlying usage or billing rows are changed.
  data = ops = { ...data, accounts:distinct(data.accounts,"id"),
    leads:distinct(data.leads,"id"), partner:distinct(data.partner,"reference") };
  const tabs = {
    overview:["Overview","layers"], users:["Accounts","bud"], requests:["Requests","flow"],
    activity:["Activity","history"], partner:["Partners","next"], settings:["Settings","settings"],
  };
  if (!Object.hasOwn(tabs,page)) return;
  const messages = data.usage.reduce((n,x) => n + (x.messages || 0), 0);
  const builds = data.usage.reduce((n,x) => n + (x.builds || 0), 0);
  const chatCredits = messages * state.credits.rates.chat;
  const buildCredits = builds * state.credits.rates.build;
  const spent = chatCredits + buildCredits;
  const cost = data.usage.reduce((a, x) => a + x.cost, 0);
  const mrr = data.accounts
    .filter((a) => a.tier !== "Free" && a.billing?.amount != null)
    .reduce(
      (n, a) => n + a.billing.amount / (a.billing.period === "year" ? 12 : 1),
      0,
    );
  const metrics = [
    [data.accounts.length, "Accounts"],
    [money(mrr), "Test MRR"],
    [
      data.sales.reduce((n, x) => n + x.amount, 0) / 100 + " SEK",
      "Stripe test sales",
    ],
    [
      data.usage.reduce((s, x) => s + x.input + x.output, 0),
      "Tokens · model calls",
    ],
    [builds, "Builds"],
    [money(cost), "AI cost · known rates"],
    [money(data.config.costSEK), "Monthly expenses"],
    [data.accounts.filter((a) => a.billing?.cancels).length, "Cancelling"],
    [data.leads.length, "Requests"],
    [
      data.events.filter((x) => x.type === "host-click").length,
      "Partner clicks",
    ],
    [
      data.partner.filter((x) => x.status === "confirmed").length,
      "Manual confirmations",
    ],
    [
      money(
        data.partner
          .filter((x) => x.status === "confirmed")
          .reduce((a, x) => a + x.amount, 0) / 100,
      ),
      "Confirmed commission",
    ],
  ];
  const facts = (entries) =>
    '<dl class="ops-facts">' + entries.filter(([,v])=>v !== undefined && v !== null && v !== "")
      .map(([k,v])=>"<div><dt>"+esc(k)+"</dt><dd>"+esc(v)+"</dd></div>").join("") + "</dl>";
  const list = (title, items, describe) =>
    '<details><summary>'+title+' · '+items.length+'</summary>'+
    (items.length ? items.map(describe).join("") : "<p>Nothing recorded yet.</p>")+"</details>";
  const timestamp = (at) => at && Number.isFinite(+new Date(at))
    ? new Date(at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}) : "";
  let html = "";
  if (page === "overview") {
    const pay = state.live ? "Sales enabled" : state.payments ? "Test checkout" : "Sales paused";
    const highlights = [0,8,5];
    const share = spent ? 100*chatCredits/spent : 0;
    html = `<section class="ops-usage" aria-label="Recorded credit usage">
      <div class="ops-orb" style="--chat:${share}%" data-empty="${!spent}" aria-hidden="true">${icon("bud")}</div>
      <div><small>Credits used</small><strong>${count(spent)}</strong>
        <div class="ops-split"><span>Chat <b>${count(chatCredits)}</b></span><span>Build <b>${count(buildCredits)}</b></span></div>
      </div>
      <div class="ops-status"><span>${pay}</span><small>All recorded usage</small></div>
    </section>
    <div class="ops-metrics">${highlights.map(i=>{
      const [v,k] = metrics[i];
      const section = i===0 ? "users" : i===8 ? "requests" : "activity";
      return button("admin",'<small>'+esc(k)+icon("next")+'</small><strong>'+esc(v)+'</strong>',section);
    }).join("")}</div>
    <details><summary>Usage, costs and referrals</summary>`+
      facts([["Chat replies",count(messages)],...metrics.filter((_,i)=>!highlights.includes(i)).map(([v,k])=>[k,v])])+
      '<p>Test sales and monthly recurring revenue exclude live payments. AI estimates exclude hardware, interrupted requests and unpriced models.</p></details>';
  }
  if (page === "settings") html = controls(data.config);
  if (page === "users")
    html =
      data.accounts
        .map(
          (x) =>
            "<details><summary>" +
            esc(x.email) +
            " · " +
            esc(x.tier) +
            '</summary><form data-form="user"><input type="hidden" name="uid" value="' +
            esc(x.id) +
            '">' +
            input(
              "credits",
              "Extra credits this month",
              "number",
              x.credits || 0,
            ) +
            check("disabled", "Suspend account").replace(
              'checkbox"',
              'checkbox" ' + (x.disabled ? "checked" : ""),
            ) +
            check("beta", "Beta access").replace(
              'checkbox"',
              'checkbox" ' + (x.beta ? "checked" : ""),
            ) +
            '<button class="pill">Update</button></form></details>',
        )
        .join("") || "<p>No accounts yet.</p>";
  if (page === "requests")
    html =
      data.leads
        .map(
          (x) =>
            "<details><summary>" +
            esc(x.service + " · " + x.name + " · " + x.delivery) +
            "</summary>" +
            facts([["Email",x.email],["Goal",x.requirements?.goal],["Tools",x.requirements?.tools],
              ["Timing",x.requirements?.timing],["Hosting",x.requirements?.hosting ? "Requested" : "—"]]) +
            button("retry", "Retry configured delivery", x.id) +
            "</details>",
        )
        .join("") || "<p>No submitted requests yet.</p>";
  if (page === "activity")
    html = facts([["API","Connected"],["Model choices",state.models.length],
      ["Payments",state.live ? "Live" : state.payments ? "Test" : "Off"],["Verified events",data.receipts]]) +
      list("Recent activity", [...data.events].sort((a,b)=>new Date(b.at)-new Date(a.at)),
        x=>facts([[x.type,timestamp(x.at) || "Recorded"]])) +
      list("Usage",data.usage,x=>facts([["Messages",x.messages],["Builds",x.builds],
        ["Tokens",x.input+x.output],["Estimated cost",money(x.cost)]])) +
      list("Test sales",data.sales,x=>facts([[timestamp(x.at) || "Sale",money(x.amount/100)]]));
  if (page === "partner")
    html =
      '<p>Manual reconciliation in öre. Reuse an existing reference to update its status. The hosting exchange always carries zero commission. A record here does not provision infrastructure.</p><form data-form="partner">' +
      input("reference", "Reference") +
      '<select name="kind"><option value="referral">Referral</option><option value="exchange">Hosting exchange</option></select><select name="direction"><option value="out">To HostHuset</option><option value="in">From HostHuset</option></select><select name="status">' +
      [
        "pending",
        "confirmed",
        "settled",
        "refunded",
        "cancelled",
        "active",
        "expired",
      ]
        .map((s) => "<option>" + s + "</option>")
        .join("") +
      "</select>" +
      input("eligible", "Eligible amount", "number", 0) +
      input("refund", "Refund amount", "number", 0) +
      input("expiry", "Hosting expiry", "date", "", "") +
      check("eligibleCustomer", "Custom development eligibility confirmed") +
      check(
        "accepted",
        "Customer accepted provider, renewal price, billing and cancellation terms",
      ) +
      '<button class="pill">Record manually</button></form>' +
      list("Referrals",data.partner,x=>facts([["Reference",x.reference],["Status",x.status],
        ["Kind",x.kind],["Expiry",x.expiry],["Amount",money(x.amount/100)]]));
  const lookup = {users:"Search by email or plan",requests:"Search requests",settings:"Find a setting"};
  const search = lookup[page] && html.includes("<details>")
    ? '<input type="search" autocomplete="off" id="ops-find" aria-label="'+lookup[page]+'" placeholder="'+lookup[page]+'"><p id="ops-empty" role="status" hidden>No matches.</p>' : "";
  modal(
    "Playground",
    '<div class="ops-layout"><nav aria-label="Manage Playground" class="ops-tabs">' +
      Object.entries(tabs).map(([k,[label,glyph]]) =>
        button("admin",icon(glyph)+label,k,page===k ? "selected" : "")).join("") +
      '</nav><div class="ops-content"><h3>'+tabs[page][0]+'</h3>' + search + html + '</div></div>',
    true,
  );
  const field = $("#ops-find");
  if (field) {
    const rows = all(".ops-content details").map(el => [el,el.textContent.toLowerCase()]);
    field.addEventListener("input", () => {
      const term = field.value.trim().toLowerCase();
      for (const [el,copy] of rows) el.hidden = !copy.includes(term);
      $("#ops-empty").hidden = rows.some(([el]) => !el.hidden);
    });
  }
  const current = $(".ops-tabs .selected");
  current.setAttribute("aria-current","page");
  current.parentElement.scrollLeft = current.offsetLeft - current.parentElement.offsetLeft - 8;
  current.focus({preventScroll:true});
}
async function act(a, id, el) {
  if (a === "close") return dialog.close();
  if (a === "send") {
    if (abort) abort.abort();
    else form.requestSubmit();
    return;
  }
  if (abort) throw Error("Stop the current response first.");
  if (a === "playground") return openPlayground();
  if (a === "ops" && hosted && !state.owner) throw Error("Sign in as the site owner and enable Devmode first.");
  if(a==="google"){
    el.disabled=true;
    try { location.assign((await request("google-start")).url); }
    catch(error){ el.disabled=false;throw error; }
    return;
  }
  if (a === "reveal") {
    const field=panel.querySelector('[name=password]');
    field.type=field.type==="password"?"text":"password";
    const toggle=panel.querySelector('[data-do=reveal]');
    toggle.textContent=field.type==="text"?"Hide":"Show";
    toggle.setAttribute("aria-label",toggle.textContent+" password");
    toggle.setAttribute("aria-pressed",String(field.type==="text"));return;
  }
  if(a==="quote")return businessQuote();
  if(a==="start-project")return startProject();
  if (a === "prompt") return modal("Shape my prompt",
    '<p>Aim for a specific result. Edit the draft before sending it.</p><form data-form="prompt">'+
    input("idea","What should BudAI help you do?","text",box.value,'required maxlength="2500" placeholder="Plan a booking tool"')+
    input("audience","Who is it for?","text","",'required maxlength="220" placeholder="Independent hairdressers"')+
    '<label>First result<select name="output"><option>A short action plan</option><option>A working code example</option><option>A project brief</option><option>A list of risks and ways to test them</option></select></label>'+
    '<button class="pill">Use draft</button></form>');
  if (a === "demo") return bandDemo(modal,box,dialog,isolatedFrame);
  if (a === "clock") return timeStudy(modal,box,dialog);
  if (a === "info")
    return modal(
      "About BudAI",
      "<p>BudAI is an independent Stilledev product for exploring ideas, creating working prototypes and getting help with projects. It can make mistakes; review generated work before using it.</p><p>Guest history expires after a day. Account history stays private until you delete it. Uploaded files are processed for one answer. A submitted enquiry is kept separately for up to 90 days. Never include passwords, confidential material or sensitive personal information. The owner dashboard has no private chat viewer.</p><p>Scan can check one public page and up to four same-site links. A report is stored for one hour, or with a conversation if you ask for help. Read the Legal pages for details about service providers and data processing.</p><p>Your credits reset " +
        (state.guest ? "daily" : "monthly") +
        ' at midnight UTC.</p><a href="/legal/privacy">Privacy policy ↗</a>' +
        button("new", "Start over"),
    );
  if (a === "new") return change(mode);
  if (a === "show") return $main.classList.remove("showchat");
  if (a === "backchat") return $main.classList.add("showchat");
  if (a === "attach") {
    if (!state.plan.files) return plans();
    return $("#file").click();
  }
  if (a === "clearfile") return resetFile();
  if (a === "example") {
    const examples = {
      quick: [
        "I want to use my own domain for email. Help me set it up without losing my existing messages.",
        "My computer has slowed down. Help me find the cause before I replace anything.",
        "I want my files backed up automatically. How can I check that I can restore them?",
      ],
      custom: [
        "I want customers to see available times, book from their phone and get a confirmation.",
        "I want a small online shop with a simple checkout. Help me choose what to launch with.",
        "I want a portfolio that shows my best projects and makes it easy to ask for a quote.",
      ],
      chat: [
        "I am planning a 2D puzzle game and need help deciding where to start.",
        "I have an app idea and want to explore the key features.",
        "Explain how this code works and suggest a next step.",
      ],
      build: [
        "A neighbourhood bakery in Malmö. Warm colours with an editorial style.",
        "A nocturnal design portfolio for a creative studio.",
        "A bold cobalt festival page for an outdoor jazz event.",
      ],
      automate: [
        "I lose time following up on new leads.",
        "I manually sort our support inbox every day.",
        "I want a bot that welcomes people to our Discord server.",
      ],
    };
    const sample = (examples[mode] || products[mode][4])[+id];
    // These are draft starters. Keep any details the customer has typed.
    if (examples[mode]) {
      const current = box.value.trim();
      const last = examples[mode].find(t=>current === t || current.startsWith(t+"\n"));
      const details = last ? current.slice(last.length).trim() : current;
      const next = sample + (details ? "\n"+details : "");
      if (next.length > box.maxLength) throw Error("Shorten your message to make room for this starter.");
      box.value = next;
    } else box.value = sample;
    box.dispatchEvent(new Event("input"));
    box.focus();
    if (mode === "quick" || mode === "custom") {
      box.setSelectionRange(0,0);
      box.scrollTop = 0;
    }
    return;
  }
  if (a === "history") return historyList();
  if (a === "read") {
    const t = await request("read", { id });
    return change(t.mode, t);
  }
  if (a === "rename" || a === "delete") {
    const item = state.history.find((x) => x.id === id);
    return modal(
      a === "delete" ? "Delete conversation?" : "Rename conversation",
      '<form data-form="' +
        a +
        '"><input type="hidden" name="id" value="' +
        id +
        '">' +
        (a === "rename"
          ? input("title", "Title", "text", item.title)
          : "<p>All saved versions will also be deleted. Submitted enquiries are separate.</p>") +
        '<button class="pill">' +
        a +
        "</button></form>",
    );
  }
  if (a === "edit" || a === "regen") {
    edit = +id;
    box.value = thread.messages[edit].content;
    box.focus();
    message(
      "This replaces subsequent messages. Saved website versions remain.",
    );
    if (a === "regen") return ask(box.value);
    return;
  }
  if (a === "copy" || a === "coupon") {
    await navigator.clipboard.writeText(
      a === "coupon" ? state.partner.code : thread.messages[id].content,
    );
    el.textContent = "Copied";
    return;
  }
  if (a === "download")
    return download(
      "BudAI.md",
      thread.messages
        .map((m) => "## " + m.role + "\n\n" + m.content)
        .join("\n\n"),
      "text/markdown",
    );
  if (a === "view" || a === "size" || a === "file") {
    if (a === "view") view = id;
    if (a === "size") device = id;
    if (a === "file") tab = id;
    return renderEditor();
  }
  if (["save", "restore", "zip"].includes(a)) {
    if (a === "zip" ? !state.plan.export : !state.plan.save) return plans();
    if (a === "zip") {
      if (
        JSON.stringify(files) !== JSON.stringify(thread.versions.at(-1).files)
      )
        throw Error("Save your changes before exporting.");
      const v = await request("export", { id: thread.id });
      return download(
        "budai-site.zip",
        zipSync(
          Object.fromEntries(
            Object.entries(v).map(([k, s]) => [k, strToU8(s)]),
          ),
        ),
        "application/zip",
      );
    }
    thread = await request(a, {
      id: thread.id,
      files,
      version: $("#version").value,
    });
    showFiles(thread.versions.at(-1).files);
    message("Saved as v" + thread.versions.length);
    return;
  }
  if (a === "report")
    return download(
      "scan.json",
      JSON.stringify(report.report, null, 2),
      "application/json",
    );
  if (a === "discuss") {
    selected = all("#report input:checked").map((x) => Number(x.value));
    const names = selected.map((i) => report.report.checks[i].name);
    form.hidden = false;
    box.value = "";
    box.placeholder = "Ask about these findings…";
    return ask(
      "Help me improve " +
        report.report.url +
        ". " +
        (names.length
          ? "I selected " + names.join(", ") + "."
          : "Which improvements should I consider?"),
    );
  }
  if (a === "host") return hosting();
  if (a === "request") return review();
  if (a === "account" || a === "register") return account(a === "register");
  if (a === "plans" || a === "period") return plans(id || "month");
  if (a === "buy") {
    choice = id;
    return checkoutReview();
  }
  if(a==="refresh-billing"){await sync();return account(false,true)}
  if (a === "portal") {
    location.assign((await request("portal")).url);
    return;
  }
  if (a === "logout") {
    await request("logout");
    return location.reload();
  }
  if (a === "remove")
    return modal(
      "Delete this account?",
      '<p>Deletes private chats and projects. Submitted requests and payment records are separate.</p><form data-form="delete-account">' +
        (state.googleAccount ? input("email","Confirm email within five minutes of signing in","email") :
          input("password", "Confirm password", "password")) +
        check("confirm", "Delete my account permanently.", true) +
        '<button class="pill">Delete permanently</button></form>',
    );
  if (a === "ops")
    return state.owner
      ? admin(await request("admin/overview"))
      : modal(
          "Playground admin",
          '<form data-form="unlock">' +
            input("key", "Private development key", "password") +
            '<button class="pill">Unlock</button></form>',
        );
  if (a === "admin") return admin(ops, id);
  if (a === "retry")
    return admin(await request("admin/retry", { id }), "requests");
}
async function submit(f) {
  const action = f.dataset.form,
    b = fields(f);
  if(action==="quote"){
    if(!b.company.trim()||!b.scope.trim())throw Error("Add your company and a short description.");
    const body=["Hi Oliver,","", "I’d like a quote for "+b.company.trim()+".", b.team?"Team size — "+b.team:"",b.scope.trim(),"","Please include the scope, total and any applicable VAT.","","Thank you!"].join("\n");
    modal("Your request",'<label>To info@stilledev.se<textarea rows="8" readonly>'+esc(body)+'</textarea></label><p>Review and send from your email app or copy the text above.</p><a class="pill" href="mailto:info@stilledev.se?subject=BudAI%20Business&amp;body='+encodeURIComponent(body)+'">Open email app '+icon("next")+'</a>');
    return;
  }
  if(action==="project"){
    const opening={custom:"I’d like to plan a website or app.",automate:"I’d like to automate a recurring task.",quick:"I need help with a technical issue.",chat:"Help me explore an idea."};
    if(!Object.hasOwn(opening,b.route))return;
    change(b.route);
    box.value=[opening[b.route],b.note.trim(),"Ask me one question at a time."].filter(Boolean).join("\n");
    box.dispatchEvent(new Event("input"));box.focus();return;
  }
  if(action==="prompt"){
    box.value=[b.idea.trim(),"Audience: "+b.audience.trim(),"Please start with: "+b.output+".","Ask me before making assumptions."].join("\n");
    dialog.close();box.dispatchEvent(new Event("input"));box.focus();return;
  }
  if (action === "identity") {
    await request(signup ? "register" : "login", b);
    await sync();
    const pending = choice;
    change(mode);
    choice = pending;
    if (choice) checkoutReview();
    return;
  }
  if (action === "pay") {
    const [tier, period] = choice.split(":");
    location.assign(
      (await request("checkout", { tier, period, ref: b.ref, renew:b.renew==="on", live:!!state.live, personal:b.personal==="on", total:state.plans[tier][period==="year"?"annual":"price"], credits:state.plans[tier].credits, tax:state.tax })).url,
    );
    return;
  }
  if (action === "unlock") {
    await request("unlock", b);
    await sync();
    return admin(await request("admin/overview"));
  }
  if (["partner", "settings", "user"].includes(action)) {
    if (action === "settings") b.config = updated(f, ops.config);
    for (const key of ["eligible", "refund", "credits"])
      if (key in b) b[key] = Number(b[key]);
    const result = await request("admin/" + action, b);
    await sync();
    return admin(result, action === "user" ? "users" : action);
  }
  if (action === "delete-account") {
    await request(action, { ...b, confirm: b.confirm === "on" });
    return location.reload();
  }
  if (action === "rename" || action === "delete") {
    await request(action, b);
    await sync();
    if (thread?.id === b.id) change(mode);
    return historyList();
  }
  if (action === "submit") {
    $("#error").textContent = "Preparing the project summary…";
    const result = await request("submit", {
      ...b,
      id: thread.id,
      revision: thread.messages.length,
      consent: b.consent === "on",
    });
    modal(
      "Request recorded",
      "<p>Reference " +
        esc(result.id) +
        "</p><p>" +
        (result.delivery === "sent"
          ? "Delivered for review. A personal quote must be confirmed by Oliver."
          : result.delivery === "inbox" ? "Saved in Oliver’s Stilledev inbox for review. There is no charge." : result.delivery === "preview"
            ? "Saved in the development inbox only. No email was sent."
            : "Email pending. The request has been saved. Do not resubmit.") +
        "</p>" +
        button("new", "Done", "", "pill"),
    );
  }
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("button");
  if (!target) return;
  const { do: a, id, go } = target.dataset;
  if (go) return switchTool(go);
  if (a) {
    e.preventDefault();
    act(a, id, target).catch(problem);
  }
});
form.onsubmit = (e) => {
  e.preventDefault();
  if (!box.value.trim() || abort) return;
  (mode === "scan" && !thread ? scan() : ask(box.value.trim())).catch(problem);
};
box.onkeydown = (e) => {
  if (
    e.key === "Enter" &&
    !e.shiftKey &&
    !e.isComposing &&
    !matchMedia("(pointer:coarse)").matches
  ) {
    e.preventDefault();
    form.requestSubmit();
  }
};
$("#model").onchange = (e) => {
  model = e.target.value;
  meter();
};
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 1050000)
    return message("Choose a file smaller than 1 MB.", true);
  if (file.type.startsWith("image/")) {
    if (!state.models.find((x) => x.key === model).vision)
      return message("Choose a model with vision first.", true);
    const bytes = new Uint8Array(await file.arrayBuffer());
    attachment = {
      type: file.type,
      data: btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join("")),
    };
  } else
    attachment = {
      type: "text/plain",
      text: (await file.text()).slice(0, 12000),
    };
  $("#attached").innerHTML = esc(file.name) + button("clearfile", "Remove");
};
panel.onsubmit = (e) => {
  e.preventDefault();
  const f = e.target,
    submitter = e.submitter;
  if (submitter) submitter.disabled = true;
  submit(f)
    .catch(problem)
    .finally(() => {
      if (submitter) submitter.disabled = false;
    });
};
async function init() {
  const params = new URLSearchParams(location.search);
  const starter=location.hash==="#start";
  const playground=playgroundRoute();
  const launch=location.hash.match(/^#launch=(Website|Store|App)-([0-5])$/);
  let authError;
  if(params.has("code")||params.has("error")){
    history.replaceState(null,"",location.pathname);
    if(params.has("code")&&params.has("state")){
      try { await request("google-finish",{code:params.get("code"),state:params.get("state")}); }
      catch(e){authError=e;}
    } else authError=Error("Sign-in cancelled. You can try again or use email.");
  }
  await sync();
  change(
    Object.hasOwn(products, params.get("mode")) ? params.get("mode") : "chat",
  );
  if(authError){account();problem(authError);}
  if(starter && !authError)startProject();
  if(playground && !authError)openPlayground(playground[1]);
  if(launch && !authError){
    const type=launch[1].toLowerCase();
    const step=["the main action for a new visitor","mobile layout and keyboard access",
      {app:"installation and account recovery",store:"a sandbox order and refund",website:"the contact form and inbox"}[type],
      "privacy choices","restoring a backup","ownership and support after launch"][Number(launch[2])];
    box.value="I'm preparing "+(type==="app"?"an ":"a ")+type+" for launch. Walk me through testing "+step+". Ask one question at a time.";
    box.dispatchEvent(new Event("input"));
    history.replaceState(null,"",location.pathname);
  }
  if (params.has("billing")) {
    const pending=params.get("billing")==="return" && state.payments;
    account(false,pending);
    if (params.get("billing")==="cancel") $("#error").textContent="Checkout cancelled. Your plan is unchanged.";
    if(pending&&!state.guest){
      for(const wait of [1300,2600,4200]){
        if(state.sandbox?.status==="active"||(state.billing?.status==="active" && state.tier!=="Free")) break;
        await new Promise(resolve=>setTimeout(resolve,wait));
        if(!dialog.open||!$(".test-receipt"))break;
        await sync();
        if(!dialog.open||!$(".test-receipt"))break;
        account(false,true);
      }
    }
  }
  if (params.has("console")) act("ops").catch(problem);
}
init().catch(problem);


// Keep the canvas above the actual heading, even at 200% zoom or with an open keyboard.
const workspace = $("#workspace"), environment=$("#environment");
function fitArtwork() {
  if ($("#intro").hidden) return;
  const room=$("#intro").getBoundingClientRect().top-workspace.getBoundingClientRect().top+workspace.scrollTop-12;
  environment.style.height=Math.max(0,room)+"px";
  const finish=$("#finish");
  finish.style.setProperty("--finish-size", Math.min(innerWidth*.64,room*.92)+"px");
  finish.style.setProperty("--finish-y",room*.5+"px");
}
let layoutFrame=0;
const observeLayout=new ResizeObserver(()=>{
  if(layoutFrame)return;
  layoutFrame=requestAnimationFrame(()=>{
    layoutFrame=0;
    const footerHeight=$("footer").offsetHeight+"px";
    const style=document.documentElement.style;
    if(style.getPropertyValue("--workspace-footer")!==footerHeight)
      style.setProperty("--workspace-footer",footerHeight);
    fitArtwork();
  });
});
for(const region of [workspace,$("#intro"),$("#controls"),$("footer")])observeLayout.observe(region);
workspace.addEventListener("scroll",()=>{environment.style.transform="translateY(-"+workspace.scrollTop+"px)";$("#finish").style.marginTop=(-workspace.scrollTop)+"px"},{passive:true});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape" && abort && !dialog.open)abort.abort();
});
