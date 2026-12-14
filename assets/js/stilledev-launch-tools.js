(() => {
    const trigger = document.querySelector('a[href="#selected-work"]');
    const dialog = document.getElementById("selected-work");
    if (!trigger || !dialog) return;

    let stage;
    let wasInert;
    let interaction;
    let prevented;

    trigger.addEventListener("click", event => {
        event.preventDefault();
        if (dialog.open) return;
        dialog.showModal();
        stage = document.getElementById("Stage");
        if (stage) {
            wasInert = stage.inert;
            stage.inert = true;
        }
        interaction = window.GLUI;
        if (interaction) {
            prevented = interaction.PREVENT_INTERACTION;
            interaction.PREVENT_INTERACTION = true;
        }
    });

    for (const type of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "wheel", "keydown"]) {
        dialog.addEventListener(type, event => event.stopPropagation());
    }

    dialog.addEventListener("close", () => {
        if (dialog.open) return;
        if (stage) stage.inert = wasInert;
        if (interaction) interaction.PREVENT_INTERACTION = prevented;
        trigger.focus({ preventScroll: true });
    });
})();

// Load the January project only after the release layer grants access.
// Middleware independently protects the module and every media file it uses.
(() => {
    const observer = new MutationObserver(load);
    observer.observe(document.documentElement, {attributes:true, attributeFilter:["data-stilledev-release-tools"]});
    function load() {
        if (!document.documentElement.hasAttribute("data-stilledev-release-tools")) return;
        observer.disconnect();
        import("/oliver-profile/studio/entry.js").catch(()=>{});
    }
    load();
})();
