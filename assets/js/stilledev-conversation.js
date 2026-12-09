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

    window.StilledevConversation = { open };
    document.querySelectorAll("[data-open-conversation]").forEach(button => {
        button.hidden = false;
        button.addEventListener("click", open);
    });
    dialog.querySelectorAll("[data-select-mode]").forEach(button => {
        button.addEventListener("click", () => select(button.dataset.selectMode));
    });

    for (const form of forms) {
        const status = form.querySelector("[data-conversation-status]");
        const submit = form.querySelector('[type="submit"]');
        let requestId = "";
        form.addEventListener("input", () => { requestId = ""; });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (submit.disabled) return;
            submit.disabled = true;
            status.textContent = form.dataset.mode === "ai" ? "BudAI is thinking…" : "Sending…";

            try {
                requestId ||= crypto.randomUUID();
                const payload = Object.fromEntries(new FormData(form));
                const response = await fetch("/api/conversation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...payload, mode: form.dataset.mode, requestId }),
                    signal: AbortSignal.timeout(25_000),
                });
                const result = await response.json();
                status.textContent = response.ok ? result.reply : result.error;
                if (response.ok && form.dataset.mode === "private") {
                    requestId = "";
                    form.reset();
                }
            } catch {
                status.textContent = "The service could not be reached. Please try again.";
            } finally {
                submit.disabled = false;
            }
        });
    }
})();
