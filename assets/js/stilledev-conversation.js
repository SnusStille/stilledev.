(() => {
    if (window.StilledevContactBackdrop) return;
    const dialog = document.querySelector("#stilledev-conversation");
    if (!dialog) return;
    const choices = dialog.querySelector("[data-conversation-choices]");
    const forms = [...dialog.querySelectorAll("form[data-mode]")];

    function select(mode) {
        choices.hidden = Boolean(mode);
        for (const form of forms) form.hidden = form.dataset.mode !== mode;
        const chosen = forms.find(form => !form.hidden);
        (chosen?.querySelector("input, textarea") || choices.querySelector("button")).focus();
    }

    function open() {
        if (dialog.open) return;
        dialog.showModal();
        select("");
    }

    function studioAnswer(question) {
        const words = question.toLowerCase();
        if (/kontakt|contact|mail|e-post|instagram|linkedin/.test(words)) {
            return "Contact Oliver at info@stilledev.se. You can also use Message Oliver privately here.";
        }
        if (/pris|kostnad|budget|price|quote|cost|offert/.test(words)) {
            return "Pricing depends on the scope. Send Oliver a short brief with your goals, budget and timing to discuss a quote.";
        }
        if (/göteborg|gothenburg|var.*finns|location|based|sweden|sverige/.test(words)) {
            return "Stilledev EF is based in Gothenburg, Sweden.";
        }
        if (/stilledev|tjänst|services|webb|website|design|projekt|project|build/.test(words)) {
            return "Stilledev EF is Oliver Stille’s independent digital studio. It builds interactive websites and digital experiences using code, motion and design.";
        }
        return "Try asking what Stilledev does, where it’s based, how to get a quote, or how to contact Oliver.";
    }

    function showFallback(form, payload, status) {
        if (form.dataset.mode === "ai") {
            status.textContent = "Studio guide · automatic answers\n" + studioAnswer(payload.message);
            return;
        }

        const fallback = form.querySelector("[data-email-fallback]");
        const body = "Name: " + payload.name + "\nReply email: " + payload.email + "\n\n" + payload.message;
        fallback.href = "mailto:info@stilledev.se?subject=" +
            encodeURIComponent("Private message to Oliver") + "&body=" + encodeURIComponent(body);
        fallback.hidden = false;
        status.textContent = "Website delivery is unavailable. Your message is ready to send in your email app.";
    }

    window.StilledevConversation = { open };
    document.querySelectorAll("[data-open-conversation]").forEach(button => {
        button.hidden = false;
        button.addEventListener("click", open);
    });
    dialog.querySelectorAll("[data-select-mode]").forEach(button => {
        button.addEventListener("click", () => select(button.dataset.selectMode));
    });
    dialog.querySelectorAll("[data-prompt-chip]").forEach(chip => {
        chip.addEventListener("click", () => {
            const textarea = dialog.querySelector('form[data-mode="ai"] textarea[name="message"]');
            if (!textarea) return;
            textarea.value = chip.dataset.promptChip;
            textarea.focus();
        });
    });
    document.querySelectorAll("[data-copy-discord]").forEach(button => {
        button.addEventListener("click", async () => {
            const handle = button.dataset.copyDiscord;
            const original = button.textContent;
            try {
                await navigator.clipboard.writeText(handle);
                button.textContent = "Discord: " + handle + " (Copied!)";
            } catch {
                button.textContent = "Discord: " + handle;
            }
            setTimeout(() => { button.textContent = original; }, 2200);
        });
    });

    for (const form of forms) {
        const status = form.querySelector("[data-conversation-status]");
        const submit = form.querySelector('[type="submit"]');
        const email = form.querySelector("[data-email-fallback]");
        let requestId = "";
        form.addEventListener("input", () => {
            requestId = "";
            if (email) email.hidden = true;
        });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (submit.disabled) return;
            submit.disabled = true;
            if (email) email.hidden = true;
            status.textContent = form.dataset.mode === "ai" ? "BudAI is thinking…" : "Sending…";

            const payload = Object.fromEntries(new FormData(form));
            try {
                requestId ||= crypto.randomUUID();
                const response = await fetch("/api/conversation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...payload, mode: form.dataset.mode, requestId }),
                    signal: AbortSignal.timeout(25_000),
                });
                if ([404, 502, 503, 504].includes(response.status)) {
                    showFallback(form, payload, status);
                    return;
                }
                const result = await response.json();
                status.textContent = response.ok ? result.reply : result.error;
                if (response.ok && form.dataset.mode === "private") {
                    requestId = "";
                    form.reset();
                }
            } catch {
                showFallback(form, payload, status);
            } finally {
                submit.disabled = false;
            }
        });
    }
})();
