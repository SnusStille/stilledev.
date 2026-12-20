// The Labs header mounts after the scene has loaded. Delegate to its current
// controls so the same keyboard behaviour works on project changes and BudAI.
(() => {
    const trigger = () => document.getElementById("studio-switch");
    const menu = () => document.getElementById("studio-links");
    function expand(open) {
        const panel = menu();
        if (!panel || panel.hidden === !open) return;
        panel.hidden = !open;
        trigger().setAttribute("aria-expanded", String(open));
        document.dispatchEvent(new Event("studio-menu-change"));
    }
    document.addEventListener("click", event => {
        if (event.target.closest("#studio-switch")) expand(menu().hidden);
        else if (!event.target.closest("#studio-links [data-document-music], #studio-links [data-portfolio-sound]")) expand(false);
    });
    document.addEventListener("focusin", event => {
        if (!event.target.closest(".studio-mark")) expand(false);
    });
    document.addEventListener("keydown", event => {
        const panel = menu();
        if (!panel) return;
        if (event.key === "Escape" && !panel.hidden) {
            expand(false);
            trigger().focus();
            return;
        }
        const fromTrigger = event.target === trigger();
        if (fromTrigger && ["ArrowUp", "ArrowDown"].includes(event.key)) expand(true);
        else if (panel.hidden || !panel.contains(event.target) ||
            !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const items = [...panel.querySelectorAll("a, button")];
        const i = items.indexOf(event.target);
        const first = event.key === "Home" || (fromTrigger && event.key === "ArrowDown");
        const last = event.key === "End" || (fromTrigger && event.key === "ArrowUp");
        items[first ? 0 : last ? items.length - 1 :
            (i + items.length + (event.key === "ArrowUp" ? -1 : 1)) % items.length].focus();
    });
})();
