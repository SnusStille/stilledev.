(() => {
  const panel = document.querySelector("[data-panel]"),
    section = document.querySelector("#orders");
  if (!section || !panel) return;
  const view = section.querySelector("[data-orders]"),
    notice = section.querySelector("[data-order-status]");
  const create = section.querySelector("[data-new-order]");
  const money = (n) =>
    new Intl.NumberFormat("sv-SE", {
      style: "currency",
      currency: "SEK",
    }).format(n / 100);
  const date = (v) =>
    new Date(v).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const phases = ["planned", "working", "review", "delivered", "cancelled"];
  const states = [
    "draft",
    "preparing",
    "stripe_draft",
    "open",
    "paid",
    "void",
    "uncollectible",
    "deleted",
  ];
  const title = (s) => s[0].toUpperCase() + s.slice(1).replaceAll("_", " ");
  let epoch = 0,
    busy = false,
    offset = 0,
    filter = "",
    search = "",
    config,
    fromProject,
    editing = false;
  function node(tag, text = "", cls = "") {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    return el;
  }
  function button(label, fn, cls = "") {
    const el = node("button", label, cls);
    el.type = "button";
    el.onclick = fn;
    return el;
  }
  function select(label, values, selected) {
    const el = node("select");
    el.setAttribute("aria-label", label);
    for (const value of values)
      el.add(
        new Option(
          value ? title(value) : "All invoices",
          value,
          false,
          value === selected,
        ),
      );
    return el;
  }
  function field(parent, name, props) {
    const label = node("label", name),
      input = node("input");
    Object.assign(input, { required: true, ...props });
    label.append(input);
    parent.append(label);
    return input;
  }
  function setBusy(flag) {
    busy = flag;
    view.inert = flag;
    create.disabled = flag;
  }
  async function request(action, data, show) {
    if (busy || panel.hidden) return;
    const id = ++epoch;
    setBusy(true);
    notice.textContent = "Updating…";
    try {
      const res = await fetch("/api/admin/data", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(29500),
        body: JSON.stringify({ action: "order-" + action, ...data }),
      });
      const result = await res.json();
      if (epoch !== id || panel.hidden) return;
      if (!res.ok)
        throw Error(
          res.status === 401
            ? "Sign in again."
            : result.error || "Order unavailable.",
        );
      notice.textContent = "";
      setBusy(false);
      show(result);
    } catch (e) {
      if (epoch === id)
        notice.textContent =
          e.name === "TimeoutError"
            ? "No confirmation. Refresh before retrying."
            : e.message;
    } finally {
      if (epoch === id) setBusy(false);
    }
  }
  function badge(o) {
    const late =
      o.status === "open" && o.due_at && Date.parse(o.due_at) < Date.now();
    return node(
      "span",
      late ? "Overdue" : title(o.status),
      "order-tag " + (late ? "late" : o.status),
    );
  }
  function list() {
    editing = false;
    create.hidden = false;
    request("list", { offset, filter, search }, (r) => {
      config = r.config;
      if (fromProject) {
        const seed = fromProject;
        fromProject = null;
        edit(seed);
        return;
      }
      const bar = node("form", "", "order-bar");
      const query = node("input");
      query.type = "search";
      query.placeholder = "Order, name or email";
      query.maxLength = 80;
      query.setAttribute("aria-label", "Search orders");
      query.value = search;
      bar.onsubmit = (e) => {
        e.preventDefault();
        search = query.value.trim();
        offset = 0;
        list();
      };
      const state = select("Filter invoices", ["", "overdue", "due_soon", ...states], filter);
      state.options[2].textContent = "Due within 7 days";
      state.onchange = () => {
        search = query.value.trim();
        filter = state.value;
        offset = 0;
        list();
      };
      const data = node("div", "", "order-list");
      bar.append(
        query,
        node("button", "Search"),
        state,
        node(
          "small",
          !config.connected
            ? "Saved drafts only"
            : !config.tax
              ? config.confirmExemption
                ? "Confirm VAT per order"
                : "Drafts only · Confirm VAT"
              : config.live
                ? "Stripe · Live"
                : "Stripe · Test",
        ),
        button("Refresh", list),
      );
      view.replaceChildren(bar, data);
      for (const o of r.rows) {
        const item = button("", () => detail(o), "order-row");
        const main = node("span");
        main.append(
          node("strong", o.title),
          node("small", o.customer_name + " · " + date(o.created_at)),
        );
        if (o.status === "open" && o.due_at)
          main.append(node("small", "Due " + date(o.due_at) + " · Remaining " + money(o.remaining ?? o.amount), "order-due"));
        item.append(
          node("small", "SD-" + o.number),
          main,
          node("small", title(o.phase)),
          badge(o),
          node("strong", money(o.amount)),
        );
        data.append(item);
      }
      if (!r.rows.length) {
        const empty = node("div", "", "order-empty");
        empty.append(
          node(
            "h3",
            search || filter ? "No matching invoices" : "Your first order",
          ),
          node(
            "p",
            search || filter
              ? "Change the filter to see other orders."
              : "Start from a client project or create an order here. Set a price for each part of the work, then review the invoice before issuing it.",
          ),
          button(search || filter ? "Clear filter" : "Create draft", () => {
            if (search || filter) {
              search = filter = "";
              offset = 0;
              list();
            } else edit();
          }),
        );
        data.append(empty);
      }
      const pager = node("div", "", "order-bar");
      if (offset)
        pager.append(
          button("Previous", () => {
            offset -= 25;
            list();
          }),
        );
      if (r.more)
        pager.append(
          button("Next", () => {
            offset += 25;
            list();
          }),
        );
      view.append(pager);
    });
  }
  function edit(o = {}) {
    editing = true;
    create.hidden = true;
    notice.textContent = "";
    const form = node("form", "", "order-sheet"),
      grid = node("div", "", "order-grid"),
      lines = node("div", "", "order-lines");
    const id = o.id || crypto.randomUUID();
    const category = select(
      "Project type",
      ["website", "game", "app", "support", "other"],
      o.category,
    );
    const type = node("label", "Project type");
    type.append(category);
    const project = field(grid, "Order title", {
      value: o.title || "",
      maxLength: 100,
      minLength: 2,
    });
    grid.append(type);
    const customer = field(grid, "Customer or company", {
      value: o.customer_name || "",
      maxLength: 100,
      minLength: 2,
    });
    const email = field(grid, "Customer email", {
      type: "email",
      value: o.customer_email || "",
      maxLength: 254,
    });
    const address = node("details", "", "order-address");
    address.append(node("summary", "Billing address & buyer reference"));
    const billing = node("div", "", "order-grid");
    const street = field(billing, "Street address", {
      required: false,
      value: o.bill_street || "",
      maxLength: 120,
    });
    const city = field(billing, "City", {
      required: false,
      value: o.bill_city || "",
      maxLength: 60,
    });
    const postal = field(billing, "Postcode · Sweden", {
      required: false,
      value: o.bill_postcode || "",
      maxLength: 6,
      inputMode: "numeric",
    });
    const reference = field(billing, "Buyer reference", {
      required: false,
      value: o.buyer_reference || "",
      maxLength: 40,
    });
    address.append(billing);
    address.open = Boolean(o.bill_street || o.buyer_reference);
    const total = node("strong", "", "order-total");
    function collect() {
      return [...lines.children].map((row) => {
        const [desc, qty, price] = row.querySelectorAll("input");
        return {
          description: desc.value,
          quantity: Number(qty.value),
          unit: Math.round(Number(price.value) * 100),
        };
      });
    }
    function sum() {
      const data = collect();
      total.textContent =
        "Total　" + money(data.reduce((a, l) => a + l.quantity * l.unit, 0));
      add.disabled = data.length >= 12;
      for (const b of lines.querySelectorAll("button"))
        b.disabled = data.length === 1;
    }
    function line(l = { quantity: 1 }) {
      const row = node("div", "", "order-line");
      field(row, "Description", { value: l.description || "", maxLength: 92 });
      field(row, "Qty", {
        type: "number",
        min: 1,
        max: 9999,
        value: l.quantity,
      });
      field(row, "SEK per unit", {
        type: "number",
        step: "0.01",
        min: "0.01",
        max: 999999.99,
        value: l.unit ? l.unit / 100 : "",
      });
      const drop = button("×", () => {
        row.remove();
        sum();
      });
      drop.setAttribute("aria-label", "Remove item");
      row.append(drop);
      lines.append(row);
      sum();
    }
    const add = button("+ Add item", () => {
      line();
      lines.lastChild.querySelector("input").focus();
    });
    for (const item of o.lines || [undefined]) line(item);
    const tail = node("div", "", "order-grid"),
      actions = node("div", "", "order-bar");
    const note = field(tail, "Internal note", {
      required: false,
      value: o.note || "",
      maxLength: 400,
    });
    const days = field(tail, "Payment terms in days", {
      type: "number",
      value: o.days || 30,
      min: 1,
      max: 90,
    });
    actions.append(
      button("Cancel", () => (o.id ? detail(o) : list())),
      node("button", "Save draft", "order-primary"),
    );
    form.append(
      node("h3", o.number ? "Edit SD-" + o.number : "New order"),
      grid,
      address,
      node("h4", "Invoice items"),
      lines,
      add,
      total,
      tail,
      node(
        "small",
        "Use final prices in SEK. Saving a draft does not contact the customer.",
      ),
      actions,
    );
    form.oninput = sum;
    form.onsubmit = (e) => {
      e.preventDefault();
      const data = {
        id,
        revision: o.revision,
        project_id: o.project_id,
        category: category.value,
        customer_name: customer.value,
        customer_email: email.value,
        bill_street: street.value,
        bill_city: city.value,
        bill_postcode: postal.value,
        buyer_reference: reference.value,
        title: project.value,
        lines: collect(),
        note: note.value,
        days: +days.value,
      };
      if (new Blob([JSON.stringify(data)]).size > 4000) {
        notice.textContent = "Shorten the item descriptions.";
        return;
      }
      request("save", data, (r) => detail(r.order));
    };
    view.replaceChildren(form);
    project.focus();
  }
  // Render only the customer-facing fields in their own print document.
  // Browser print then has no access to the rest of the admin UI as content.
  function previewEstimate(order) {
    const dialog = node("dialog", "", "estimate-preview");
    dialog.setAttribute("aria-label", "Customer estimate");
    const toolbar = node("div");
    const frame = node("iframe");
    frame.title = "Prisförslag SD-" + order.number;
    const print = button("Print / Save PDF", () => frame.contentWindow.print());
    print.disabled = true;
    toolbar.append(button("Close", () => dialog.close()), print);
    dialog.append(toolbar, frame);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    const doc = frame.contentDocument;
    doc.documentElement.lang = "sv";
    doc.title = frame.title;
    const css = doc.createElement("link");
    css.rel = "stylesheet";
    css.href = "/assets/css/stilledev-quote.css?v=1";
    css.onload = () => { print.disabled = false; };
    css.onerror = () => { print.textContent = "Reload to print"; };
    doc.head.append(css);
    const head = node("header");
    const mark = node("img");
    mark.src = "/assets/meta/stilledev-icon.svg";
    mark.alt = "";
    head.append(mark, node("strong","Stilledev EF"), node("span","SD-" + order.number));
    const summary = node("section");
    const issued = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm"}).format(new Date());
    summary.append(node("small","Prisförslag · " + issued), node("h1",order.title), node("p","Till " + order.customer_name));
    const table = node("table");
    const tr = table.createTHead().insertRow();
    for (const label of ["Beskrivning", "Antal", "À-pris", "Summa"]) tr.append(node("th",label));
    const body = table.createTBody();
    for (const line of order.lines) {
      const row = body.insertRow();
      for (const value of [line.description, line.quantity, money(line.unit), money(line.unit * line.quantity)])
        row.insertCell().textContent = value;
    }
    const total = node("section", "", "sum");
    total.append(node("span","Totalt"), node("strong",money(order.amount)));
    const terms = node("footer");
    terms.append(
      node("strong","Preliminärt prisförslag"),
      node("p","Ingen betalning krävs. Vid beställning gäller " + order.days + " dagars betalningsvillkor."),
      node("p","Frågor om förslaget? Kontakta info@stilledev.se och ange SD-" + order.number + "."),
    );
    doc.body.append(head, summary, table, total, terms);
  }
  function detail(o) {
    editing = false;
    create.hidden = false;
    const sheet = node("article", "", "order-sheet"),
      header = node("div", "", "order-bar"),
      actions = node("div", "", "order-bar");
    header.append(
      button("← All orders", list),
      node("small", "SD-" + o.number + " · " + title(o.category)),
      badge(o),
    );
    sheet.append(
      header,
      node("h3", o.title),
      node("p", o.customer_name + " · " + o.customer_email),
    );
    if (o.bill_street)
      sheet.append(
        node(
          "small",
          o.bill_street +
            ", " +
            o.bill_postcode +
            " " +
            o.bill_city +
            ", Sweden",
        ),
      );
    if (o.buyer_reference)
      sheet.append(node("small", "Buyer reference · " + o.buyer_reference));
    for (const l of o.lines) {
      const row = node("div", "", "order-item");
      row.append(
        node("span", l.description),
        node("small", l.quantity + " × " + money(l.unit)),
        node("strong", money(l.quantity * l.unit)),
      );
      sheet.append(row);
    }
    sheet.append(
      node("strong", "Total　" + money(o.amount), "order-total"),
      node(
        "small",
        o.paid_at
          ? "Paid " + date(o.paid_at)
          : o.due_at
            ? "Due " + date(o.due_at) + " · Remaining " + money(o.remaining)
            : "Payment within " + o.days + " days",
      ),
    );
    if (o.invoice_number)
      sheet.append(node("small", "Stripe · " + o.invoice_number));
    if (o.tax_mode || config?.tax)
      sheet.append(
        node(
          "small",
          (o.tax_mode ? o.tax_mode === "no_vat" : config.tax === "exempt")
            ? "VAT exempt · Low turnover"
            : "Includes Swedish VAT (25%)",
        ),
      );
    if (o.note) sheet.append(node("p", "Internal · " + o.note));
    const change = (action, body = {}) =>
      request(action, { id: o.id, revision: o.revision, ...body }, (r) =>
        detail(r.order),
      );
    const stage = select("Project status", phases, o.phase);
    const flow = node("div", "", "order-bar");
    flow.append(
      node("small", "Delivery"),
      stage,
      button("Save status", () => change("phase", { phase: stage.value })),
    );
    sheet.append(flow);
    if (o.status === "draft") {
      actions.append(button("Edit draft", () => edit(o)));
      if (o.phase !== "cancelled")
        actions.append(
          button("Preview estimate", () => previewEstimate(o)),
          button("Copy estimate", async () => {
            // Explicit allow-list. Keep notes, delivery status and Stripe identifiers private.
            const text = [
              "Stilledev EF · Prisförslag SD-" + o.number,
              o.customer_name + " · " + o.title,
              "",
              ...o.lines.map(
                (l) =>
                  l.description +
                  " · " +
                  l.quantity +
                  " × " +
                  money(l.unit) +
                  " = " +
                  money(l.quantity * l.unit),
              ),
              "",
              "Totalt " + money(o.amount),
              "Betalningsvillkor vid beställning " + o.days + " dagar.",
              "Preliminärt prisförslag. Ingen betalning krävs.",
            ].join("\n");
            try {
              await navigator.clipboard.writeText(text);
              notice.textContent = "Estimate copied in Swedish.";
            } catch {
              const quote = node("textarea");
              quote.readOnly = true;
              quote.setAttribute("aria-label", "Estimate");
              quote.value = text;
              notice.replaceChildren(quote);
              quote.select();
            }
          }),
        );
    }
    if (["draft", "preparing"].includes(o.status) && o.phase !== "cancelled") {
      const perOrder = config?.confirmExemption && !config.tax;
      let confirmTax;
      if (!config?.connected || (!config.tax && !perOrder))
        sheet.append(
          node(
            "p",
            "Stripe issuing is paused. Confirm VAT and invoice permissions before creating a Stripe draft.",
          ),
        );
      else {
        const prepareButton = button(
          o.status === "draft" ? "Create Stripe draft" : "Retry Stripe draft",
          () => {
            if (
              confirm(
                "Prepare " +
                  money(o.amount) +
                  " in " +
                  (config.live ? "live Stripe" : "test Stripe") +
                  " for " +
                  o.customer_email +
                  "? Prices will be locked. No email will be sent.",
              )
            )
              change(
                "prepare",
                confirmTax?.checked ? { lowTurnoverExemption: o.number } : {},
              );
          },
          "order-primary",
        );
        if (perOrder && o.status === "draft") {
          const check = node("label", "", "order-tax");
          confirmTax = node("input");
          confirmTax.type = "checkbox";
          check.append(
            confirmTax,
            "I confirm that this sale is exempt from Swedish VAT due to low annual turnover.",
          );
          sheet.append(check);
          prepareButton.disabled = true;
          confirmTax.onchange = () => {
            prepareButton.disabled = !confirmTax.checked;
          };
        }
        actions.append(prepareButton);
      }
    }
    if (o.invoice_ref && o.status !== "deleted") {
      actions.append(button("Sync Stripe", () => change("sync")));
      if (
        config?.connected &&
        (config.tax || (config.confirmExemption && o.tax_mode === "no_vat")) &&
        o.status === "stripe_draft"
      )
        actions.append(
          button(
            "Issue invoice",
            () => {
              if (
                confirm(
                  "Issue a " +
                    (config?.live ? "live" : "test") +
                    " invoice for " +
                    money(o.amount) +
                    " to " +
                    o.customer_email +
                    "? This creates a payable link. No email will be sent.",
                )
              )
                change("issue", { confirm: o.number });
            },
            "order-primary",
          ),
        );
      if (
        o.invoice_url &&
        /^https:\/\/invoice\.stripe\.com\//.test(o.invoice_url)
      ) {
        actions.append(
          button("Copy invoice link", async () => {
            try {
              await navigator.clipboard.writeText(o.invoice_url);
              notice.textContent = "Invoice link copied.";
            } catch {
              notice.textContent = o.invoice_url;
            }
          }),
        );
      }
      if (
        o.invoice_pdf &&
        /^https:\/\/[^/]+\.stripe\.com\//.test(o.invoice_pdf)
      ) {
        const link = node("a", "Invoice PDF ↗");
        link.href = o.invoice_pdf;
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        actions.append(link);
      }
    }
    actions.append(
      button("Duplicate", () =>
        edit({ ...o, id: null, number: null, revision: null }),
      ),
    );
    sheet.append(actions);
    view.replaceChildren(sheet);
  }
  create.onclick = () => edit();
  window.addEventListener("stilledev-order", (e) => {
    if (panel.hidden) return;
    fromProject = e.detail;
    location.hash = "orders";
  });
  function visible() {
    if (section.hidden || panel.hidden) document.querySelector(".estimate-preview")?.close();
    if (panel.hidden) {
      epoch++;
      setBusy(false);
      config = fromProject = null;
      offset = 0;
      filter = search = "";
      editing = false;
      notice.textContent = "";
      view.replaceChildren();
    } else if (!section.hidden && (!editing || fromProject)) list();
  }
  const observer = new MutationObserver(visible);
  for (const n of [panel, section])
    observer.observe(n, { attributes: true, attributeFilter: ["hidden"] });
  visible();
})();
