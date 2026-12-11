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
    });
})();
