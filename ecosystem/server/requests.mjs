import { createHash } from "node:crypto";
import { db, isConfigured } from "../../lib/supabase.mjs";
export async function deliver(store, id) {
  const lead = store.get("inquiries", id);
  if (!lead || lead.delivery === "sent" || lead.delivery === "sending") return;
  if (process.env.ECO_DELIVERY !== "development" || !isConfigured()) return;
  const stamp = () => store.put("inquiries", id, lead);
  lead.delivery = "sending";
  stamp();
  try {
    const specification = {
      ...lead.requirements,
      summary: lead.summary,
      reference: id,
    };
    if (lead.report)
      Object.assign(specification, {
        website: lead.report.url,
        findings: JSON.stringify(lead.report),
        selected: lead.selected.join(", "),
      });
    const digest = createHash("sha256")
      .update("eco:" + id)
      .digest("hex");
    const [submitted] = await db.select(
      "stille_requests",
      "?select=thread_id&thread_id=eq." + id,
    );
    if (!submitted) {
      const [thread] = await db.select(
        "stille_threads",
        "?select=id&id=eq." + id,
      );
      if (!thread)
        await db.insert("stille_threads", {
          id,
          token_hash: digest,
          revision: 1,
          transcript: lead.transcript,
          specification,
          estimate: { service: lead.service, pricing: "manual" },
        });
      const result = await db.insert("rpc/stille_submit", {
        p_hash: digest,
        p_revision: 1,
        p_name: lead.name,
        p_email: lead.email,
      });
      if (!result) throw Error();
    }
    lead.delivery = "stored";
    stamp();
    if (
      !process.env.RESEND_API_KEY ||
      !process.env.CONTACT_FROM_EMAIL ||
      !process.env.ECO_REVIEW_EMAIL
    )
      return;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(9000),
      headers: {
        "content-type": "application/json",
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Idempotency-Key": "brief-" + id,
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL,
        to: [process.env.ECO_REVIEW_EMAIL],
        subject: "Stilledev / " + lead.service + " / " + id,
        text: JSON.stringify({ ...lead, delivery: undefined }, null, 2),
      }),
    });
    if (!r.ok) throw Error();
    lead.delivery = "sent";
    stamp();
    await db.patch("stille_requests", "?thread_id=eq." + id, {
      notified_at: new Date().toISOString(),
    });
  } catch {
    if (lead.delivery === "sending") lead.delivery = "pending";
    stamp();
  }
}
