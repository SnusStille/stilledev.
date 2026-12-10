(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const backdrop = document.querySelector(".privacy-backdrop");
    let timeout;
    const frame = document.createElement("iframe");
    frame.title = "Decorative Contact scene";
    frame.tabIndex = -1;
    frame.setAttribute("inert", "");
    frame.allow = "autoplay 'none'";

    function reveal(event) {
        if (event.origin !== location.origin ||
            event.source !== frame.contentWindow ||
            event.data !== "stilledev-contact-backdrop-ready") return;

        clearTimeout(timeout);
        backdrop.classList.add("privacy-backdrop-ready");
        window.removeEventListener("message", reveal);
    }

    window.addEventListener("message", reveal);
    frame.src = "/?privacyScene=1";
    backdrop.append(frame);
    timeout = setTimeout(() => {
        window.removeEventListener("message", reveal);
        frame.remove();
    }, 35000);
})();
