const escape = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const labels = {
  messages: "Replies",
  builds: "Site builds",
  price: "Monthly SEK",
  annual: "Annual SEK",
  save: "Save revisions",
  export: "ZIP export",
  files: "Attachments",
  models: "Model keys, comma separated",
  id: "Model ID",
  context: "Context characters",
  input: "Input SEK / 1M",
  output: "Output SEK / 1M",
  commission: "Commission %",
  discount: "Customer discount %",
  incoming: "Incoming code",
  incomingDiscount: "Incoming discount %",
  from: "Starts",
  until: "Expires",
  code: "Outgoing code",
  verified: "Outgoing offer verified",
  hosting: "Hosting exchange approved",
  costSEK: "Monthly overhead SEK",
  betaOnly: "Restrict Playground to beta accounts",
  fallback: "Fallback model key",
};
function field(key, val) {
  const name = key.split(".").at(-1);
  const title = labels[name] || name;
  let type =
    typeof val === "boolean"
      ? "checkbox"
      : typeof val === "number" || (val === null && name !== "fallback")
        ? "number"
        : ["from", "until"].includes(name)
          ? "date"
          : "text";
  const props = ' name="' + escape(key) + '"';
  if (key.startsWith("prompts."))
    return (
      "<label>" +
      escape(name) +
      "<textarea" +
      props +
      ">" +
      escape(val) +
      "</textarea></label>"
    );
  if (type === "checkbox")
    return (
      '<label class="check"><input type="checkbox"' +
      props +
      (val ? " checked" : "") +
      "> " +
      escape(title) +
      "</label>"
    );
  return (
    "<label>" +
    escape(title) +
    '<input type="' +
    type +
    '" ' +
    props +
    ' value="' +
    escape(val) +
    '" ' +
    (type === "number" ? 'min="0" step="any"' : "") +
    "></label>"
  );
}
export function controls(config) {
  const fold = (title, body) =>
    "<details><summary>" +
    escape(title) +
    '</summary><div class="setting-grid">' +
    body +
    "</div></details>";
  const group = (key, obj) =>
    Object.entries(obj)
      .map(([k, v]) => field(key + "." + k, v))
      .join("");
  return (
    '<p>Applied on the next request. Rates and price fields left blank are unconfirmed. Keep external offers disabled until verified.</p><form data-form="settings">' +
    fold(
      "Feature access",
      group("features", config.features) + field("betaOnly", config.betaOnly),
    ) +
    fold("Guest allowances per day", group("guest", config.guest)) +
    Object.entries(config.plans)
      .map(([k, v]) =>
        fold(
          "BudAI " + k + " / monthly limits",
          group("plans." + k, v) +
            (config.prices[k] ? group("prices." + k, config.prices[k]) : ""),
        ),
      )
      .join("") +
    fold("HostHuset / campaigns", group("partner", config.partner)) +
    Object.entries(config.models)
      .map(([k, v]) => fold("Model / " + k, group("models." + k, v)))
      .join("") +
    fold(
      "Provider and operating costs",
      field("fallback", config.fallback) + field("costSEK", config.costSEK),
    ) +
    fold("System prompts", group("prompts", config.prompts)) +
    '<button class="pill">Save configuration</button></form>'
  );
}
export function updated(form, config) {
  const c = structuredClone(config);
  for (const el of form.elements) {
    if (!el.name) continue;
    const path = el.name.split("."),
      key = path.pop();
    const dest = path.reduce((obj, k) => obj[k], c);
    const value = el.value.trim();
    dest[key] = Array.isArray(dest[key])
      ? value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : el.type === "checkbox"
        ? el.checked
        : el.type === "number"
          ? value === ""
            ? null
            : Number(value)
          : key === "fallback" && !value
            ? null
            : value;
  }
  return c;
}
