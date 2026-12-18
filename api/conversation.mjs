import studio from "../lib/studio.mjs";
import { query } from "../lib/request.mjs";
import { createHash } from "node:crypto";
import { db, isConfigured } from "../lib/supabase.mjs";

const activity = new Map();
const windowMs = 60_000;
const maxClients = 4096;
const contactEmail = "info@stilledev.se";

function takeSlot(req, mode) {
    const now = Date.now();
    const ip = req.headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress || "unknown";
    const key = createHash("sha256").update(String(ip)).digest("hex") + ":" + mode;
    const entry = activity.get(key);
    if (entry && entry.until > now) {
        if (entry.count >= (mode === "private" ? 3 : 8)) return false;
        entry.count++;
        return true;
    }
    for (const [client, record] of activity) {
        if (record.until <= now) activity.delete(client);
    }
    if (activity.size >= maxClients) return false;
    activity.set(key, { count: 1, until: now + windowMs });
    return true;
}

const field = (value) => typeof value === "string" ? value.trim() : "";

async function sendEmail({ name, email, message, requestId }) {
    const token = process.env.RESEND_API_KEY;
    const from = process.env.CONTACT_FROM_EMAIL;
    if (!token || !from) return null;

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
            "Idempotency-Key": requestId,
        },
        body: JSON.stringify({
            from,
            to: [contactEmail],
            reply_to: email,
            subject: "Private message from the Stilledev website",
            text: "Name: " + name + "\nEmail: " + email + "\n\n" + message +
                "\n\nReply from your own mail client, then mark it answered in the panel: https://stilledev.se/admin#messages",
        }),
        signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error("Email provider refused the request");
    return "Your message has been sent to Oliver.";
}

async function askBudAI(message) {
    const key = process.env.ANTHROPIC_API_KEY;
    const model = process.env.ANTHROPIC_MODEL;
    if (!key || !model) return null;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model,
            max_tokens: 550,
            system: "You are BudAI, Stilledev’s own AI product and assistant. Speak as BudAI, not as a third-party product or provider. Reply concisely in the visitor’s language. Never volunteer the name of an underlying model or provider; use the Legal pages for technical and privacy disclosures. For studio questions, rely on these facts: Oliver Stille runs Stilledev EF in Gothenburg, Sweden. Stilledev builds websites, software and AI solutions: professional and interactive websites, custom AI assistants and integrations, custom software and web applications, and automation of workflows and business processes. BudAI is the studio’s own product. Contact info@stilledev.se. Say when you are unsure. Do not speak as Oliver, promise work, invent prices, invent clients or projects, or claim to send emails.",
            messages: [{ role: "user", content: message }],
        }),
        signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error("AI provider refused the request");
    const result = await response.json();
    const text = result.content?.filter((item) => item.type === "text").map((item) => item.text).join("\n").trim();
    if (!text) throw new Error("Empty AI reply");
    return text;
}

export default async function handler(req, res) {
    const eco = query(req,"eco");
    if (eco) {
        const { run } = await import("../ecosystem/runtime.mjs");
        return run(req, res, eco);
    }
    if (query(req,"studio")==="1") return studio(req,res);
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Use POST." });
    }
    let origin;
    try {
        origin = new URL(req.headers.origin);
    } catch {
        return res.status(403).json({ error: "Open the form directly on the Stilledev website." });
    }
    if (origin.host !== req.headers.host ||
        !String(req.headers["content-type"]).startsWith("application/json") ||
        Number(req.headers["content-length"]) > 24_000) {
        return res.status(403).json({ error: "This request could not be accepted." });
    }

    const { mode, requestId } = req.body ?? {};
    const message = field(req.body?.message);
    const name = field(req.body?.name);
    const email = field(req.body?.email);
    if (!["private", "ai"].includes(mode) || !message || message.length > 2000) {
        return res.status(400).json({ error: "Enter a message of up to 2,000 characters." });
    }
    if (mode === "private" && (!name || name.length > 100 || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(requestId))) {
        return res.status(400).json({ error: "Enter your name and a valid reply email." });
    }
    if (!takeSlot(req, mode)) {
        res.setHeader("Retry-After", "60");
        return res.status(429).json({ error: "Too many requests. Try again in a minute." });
    }

    try {
        const reply = mode === "private"
            ? await sendEmail({ name, email, message, requestId })
            : await askBudAI(message);
        if (!reply) return res.status(503).json({
            error: mode === "private" ? "Website delivery is not configured. You can email Oliver directly." : "BudAI is not configured on this deployment.",
        });

        /* Keep the message so the panel can answer "how long does a reply
         * take" with measurements instead of a guess. Only private messages
         * are stored — a BudAI chat is not correspondence. This is after the
         * email succeeds, and its failure is logged rather than returned: the
         * visitor's message has already reached Oliver, and a missing copy in
         * the panel must not tell them it did not. */
        if (mode === "private" && isConfigured()) {
            try {
                await db.insert("messages", {
                    name,
                    email,
                    body: message,
                    request_id: requestId,
                });
            } catch (error) {
                console.error("[conversation] message not stored:", String(error?.status || error?.message || "").slice(0, 80));
            }
        }

        return res.status(200).json({ reply });
    } catch {
        return res.status(502).json({ error: "We couldn’t complete the request. Please try again." });
    }
}
