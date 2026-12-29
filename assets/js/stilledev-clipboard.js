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
    const trigger = document.querySelector("#open-studio-share");
    const dialog = document.querySelector("#studio-share");
    if (!trigger || !dialog?.showModal) return;
    const native = dialog.querySelector("[data-share-native]");
    const status = dialog.querySelector("[role=status]");
    trigger.hidden = false;
    trigger.onclick = () => {
        status.textContent = "";
        dialog.showModal();
    };
    if (navigator.share) {
        native.hidden = false;
        native.onclick = async () => {
            try {
                await navigator.share({ title: "Stilledev", url: "https://stilledev.se/" });
            } catch (error) {
                if (error.name !== "AbortError") status.textContent = "https://stilledev.se/";
            }
        };
    }
    for (const type of ["pointerdown", "click", "keydown", "wheel", "touchstart", "touchmove"])
        dialog.addEventListener(type, event => event.stopPropagation());
    window.addEventListener("stilledev-contact-change", e => {
        if (!e.detail && dialog.open) dialog.close();
    });
})();
