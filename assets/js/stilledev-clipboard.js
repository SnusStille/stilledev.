(() => {
    if (!navigator.clipboard?.writeText) return;
    const buttons = "button[data-copy-text], button[data-copy-link]";
    const timeouts = new WeakMap();

    function enable(container) {
        container.querySelectorAll(buttons).forEach(button => { button.hidden = false; });
    }

    enable(document);
    document.addEventListener("stilledev-legal-content", event => enable(event.target));
    document.addEventListener("click", async event => {
        const button = event.target.closest(buttons);
        if (!button) return;
        const feedback = button.parentElement.querySelector("[data-copy-feedback]");
        const value = button.dataset.copyText ?? new URL(button.dataset.copyLink, location.origin).href;
        clearTimeout(timeouts.get(feedback));
        try {
            await navigator.clipboard.writeText(value);
            feedback.textContent = button.dataset.copyDone;
            timeouts.set(feedback, setTimeout(() => { feedback.textContent = ""; }, 2400));
        } catch {
            feedback.textContent = value;
        }
    }, { capture: true });
})();

(() => {
    const contact = document.querySelector("#open-studio-share");
    if (typeof HTMLDialogElement === "undefined") return;
    if (contact) contact.hidden = false;
    let loading = false;
    document.addEventListener("click", async event => {
        const button = event.target.closest("#open-studio-share, [data-project-card], [data-sky-card]");
        if (!button || loading) return;
        loading = true;
        try {
            const { openCard } = await import("/assets/js/stilledev-card.js?v=1");
            await openCard(button);
        } catch {
            // Keep a usable address even if the optional card module failed to load.
            const status = button.parentElement.querySelector("[data-copy-feedback], [role=status]");
            const sky = document.documentElement.dataset.sky || "fjord";
            if (status) status.textContent = "https://www.stilledev.se/" +
                (button.dataset.projectCard ? "oliver-stille/project/"+button.dataset.projectCard : "?sky="+sky);
        } finally { loading = false; }
    }, { capture: true });
})();
