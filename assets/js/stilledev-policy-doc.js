(() => {
    document.querySelectorAll("[data-legal-print]").forEach(button => {
        button.hidden = false;
        button.addEventListener("click", () => window.print());
    });

    // Reading pages preserve the active heading when changing language.
    if (!document.getElementById("stilledev-policy-reader")) {
        document.querySelectorAll("[data-legal-language][href]").forEach(link => {
            link.addEventListener("click", () => { link.hash = location.hash; });
        });
    }

    if (!navigator.clipboard) return;
    document.querySelectorAll(".legal-page [data-legal-copy]").forEach(button => { button.hidden = false; });
    document.addEventListener("click", async event => {
        const button = event.target.closest("[data-legal-copy]");
        if (!button) return;
        const feedback = button.parentElement.querySelector("[role='status']");
        try {
            await navigator.clipboard.writeText(button.dataset.legalCopy);
            feedback.textContent = button.dataset.copied;
        } catch {
            feedback.textContent = button.dataset.legalCopy;
        }
    });
})();
