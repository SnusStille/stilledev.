(function (root) {
    "use strict";

    const copy = {
        en: {
            heading: "Website project brief",
            from: "From",
            to: "To: Oliver Stille <info@stilledev.se>",
            type: "Project",
            goal: "Goal",
            features: "Useful features",
            none: "None selected yet",
            timing: "Target timing",
            budget: "Working budget (not a quote)",
            company: "Company / organisation",
            source: "Prepared at stilledev.se/create-website",
            reviewRequired: "Review the brief before sending it.",
            sending: "Sending privately to Oliver…",
            sent: "Your brief has been sent to Oliver. Thank you.",
            error: "The brief could not be sent. You can try again or use the email version below.",
            unavailable: "Website delivery is unavailable. Your brief is ready in your email app.",
            tooMany: "Too many messages right now. Wait a minute and try again, or use the email version below.",
            emailLink: "Open this brief in your email app",
            subject: "Website project brief",
            tooLong: "The brief is too long. Shorten the project goal a little."
        },
        sv: {
            heading: "Projektbrief för hemsida",
            from: "Från",
            to: "Till: Oliver Stille <info@stilledev.se>",
            type: "Projekt",
            goal: "Mål",
            features: "Funktioner som kan vara aktuella",
            none: "Inga valda ännu",
            timing: "Önskad tidsram",
            budget: "Ungefärlig budget (inte en offert)",
            company: "Företag / organisation",
            source: "Sammanställd på stilledev.se/skapa-hemsida",
            reviewRequired: "Granska briefen innan du skickar den.",
            sending: "Skickar privat till Oliver…",
            sent: "Din brief har skickats till Oliver. Tack!",
            error: "Briefen kunde inte skickas. Försök igen eller använd mejlversionen nedan.",
            unavailable: "Formuläret kan inte skickas just nu. Din brief är klar i ditt mejlprogram.",
            tooMany: "För många meddelanden just nu. Vänta en minut och försök igen, eller använd mejlversionen nedan.",
            emailLink: "Öppna briefen i ditt mejlprogram",
            subject: "Projektbrief för hemsida",
            tooLong: "Briefen är för lång. Korta ner projektmålet lite."
        }
    };

    function text(value, max) {
        return String(value == null ? "" : value).trim().replace(/\r\n?/g, "\n").slice(0, max);
    }

    function createMessage(values, language) {
        const lang = language === "sv" ? "sv" : "en";
        const t = copy[lang];
        const features = Array.isArray(values.features)
            ? values.features.map(item => text(item, 100)).filter(Boolean)
            : [];
        const lines = [
            t.heading,
            "",
            t.type + ": " + text(values.projectType, 120),
            t.goal + ": " + text(values.goal, 700),
            t.features + ": " + (features.length ? features.join(", ") : t.none),
            t.timing + ": " + text(values.timeline, 120),
            t.budget + ": " + text(values.budget, 120)
        ];
        const company = text(values.company, 100);
        if (company) lines.push(t.company + ": " + company);
        lines.push("", t.source);
        const message = lines.join("\n");
        if (!text(values.goal, 700) || message.length > 2000) {
            throw new Error(message.length > 2000 ? t.tooLong : t.reviewRequired);
        }
        return message;
    }

    function requestUuid() {
        if (root.crypto?.randomUUID) return root.crypto.randomUUID();
        const bytes = new Uint8Array(16);
        root.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = [...bytes].map(value => value.toString(16).padStart(2, "0"));
        return hex.slice(0, 4).join("") + "-" + hex.slice(4, 6).join("") + "-" +
            hex.slice(6, 8).join("") + "-" + hex.slice(8, 10).join("") + "-" + hex.slice(10).join("");
    }

    const api = { createMessage };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    root.StilledevBrief = api;

    const form = typeof document !== "undefined" && document.querySelector("[data-website-brief]");
    if (!form) return;

    const lang = document.documentElement.lang === "sv" ? "sv" : "en";
    const t = copy[lang];
    const review = form.querySelector("[data-brief-review-panel]");
    const output = form.querySelector("[data-brief-output]");
    const count = form.querySelector("[data-brief-count]");
    const status = form.querySelector("[data-brief-status]");
    const fallback = form.querySelector("[data-brief-email]");
    const confirm = form.querySelector("[data-brief-confirm]");
    const reviewButton = form.querySelector("[data-brief-review]");
    const editButton = form.querySelector("[data-brief-edit]");
    let reviewed = false;
    let requestId = "";
    let controller;

    function selectedText(name) {
        const field = form.elements.namedItem(name);
        if (field?.tagName === "SELECT") return field.selectedOptions[0]?.textContent.trim() || "";
        const checked = form.querySelector('[name="' + name + '"]:checked');
        return checked ? (checked.closest("label")?.textContent.trim() || checked.value) : "";
    }

    function values() {
        const data = new FormData(form);
        return {
            projectType: selectedText("projectType"),
            goal: data.get("goal"),
            features: data.getAll("features").map(value => {
                const input = [...form.querySelectorAll('[name="features"]')].find(item => item.value === value);
                return input?.closest("label")?.textContent.trim() || value;
            }),
            timeline: selectedText("timeline"),
            budget: selectedText("budget"),
            company: data.get("company"),
            name: text(data.get("name"), 100),
            email: text(data.get("email"), 254)
        };
    }

    function mailto(current, message) {
        const body = t.from + ": " + current.name + " <" + current.email + ">\n\n" + message;
        return "mailto:info@stilledev.se?subject=" + encodeURIComponent(t.subject) +
            "&body=" + encodeURIComponent(body);
    }

    function invalidate() {
        reviewed = false;
        requestId = "";
        review.hidden = true;
        fallback.hidden = true;
        status.textContent = "";
        delete status.dataset.state;
    }

    function prepareReview(focus) {
        if (!form.reportValidity()) return false;
        try {
            const current = values();
            const message = createMessage(current, lang);
            const preview = [t.to, t.from + ": " + current.name + " <" + current.email + ">", "", message].join("\n");
            output.textContent = preview;
            count.textContent = message.length + " / 2000";
            fallback.href = mailto(current, message);
            fallback.textContent = t.emailLink;
            fallback.hidden = true;
            review.hidden = false;
            reviewed = true;
            status.textContent = "";
            delete status.dataset.state;
            if (focus) review.querySelector("h3").focus({ preventScroll: true });
            review.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
            return true;
        } catch (error) {
            status.textContent = error.message;
            status.dataset.state = "error";
            return false;
        }
    }

    form.addEventListener("input", invalidate);
    form.addEventListener("change", invalidate);
    reviewButton.addEventListener("click", () => prepareReview(true));
    editButton.addEventListener("click", () => {
        review.hidden = true;
        reviewed = false;
        form.querySelector('[name="goal"]').focus();
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (form.elements.namedItem("website")?.value) return;
        if (!reviewed) {
            prepareReview(true);
            return;
        }
        if (confirm.disabled) return;

        const current = values();
        let message;
        try {
            message = createMessage(current, lang);
        } catch (error) {
            invalidate();
            status.textContent = error.message;
            status.dataset.state = "error";
            return;
        }

        confirm.disabled = true;
        reviewButton.disabled = true;
        form.setAttribute("aria-busy", "true");
        status.textContent = t.sending;
        delete status.dataset.state;
        requestId ||= requestUuid();
        controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);

        try {
            const response = await fetch("/api/conversation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: "private",
                    name: current.name,
                    email: current.email,
                    message,
                    requestId
                }),
                signal: controller.signal
            });
            if ([404, 502, 503, 504].includes(response.status)) {
                fallback.hidden = false;
                status.textContent = t.unavailable;
                status.dataset.state = "error";
                return;
            }
            if (response.status === 429) {
                fallback.hidden = false;
                status.textContent = t.tooMany;
                status.dataset.state = "error";
                return;
            }
            const result = await response.json();
            if (!response.ok) {
                const failure = new Error(lang === "sv" ? t.error : (result.error || t.error));
                failure.name = "BriefApiError";
                throw failure;
            }
            form.reset();
            invalidate();
            status.textContent = t.sent;
        } catch (error) {
            fallback.hidden = false;
            status.textContent = error?.name === "BriefApiError" ? error.message : t.error;
            status.dataset.state = "error";
        } finally {
            clearTimeout(timeout);
            controller = undefined;
            confirm.disabled = false;
            reviewButton.disabled = false;
            form.removeAttribute("aria-busy");
        }
    });

    window.addEventListener("pagehide", () => controller?.abort());
})(typeof window !== "undefined" ? window : globalThis);
