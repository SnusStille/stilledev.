// Load the January project only after the release layer grants access.
// Middleware independently protects the module and every media file it uses.
(() => {
    const observer = new MutationObserver(load);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-stilledev-release-tools"] });
    function load() {
        if (!document.documentElement.hasAttribute("data-stilledev-release-tools")) return;
        observer.disconnect();
        import("/oliver-profile/studio/entry.js?v=4").catch(() => {});
    }
    load();
})();
