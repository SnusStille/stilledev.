// Match the footer to the actual scene handoff, including the HTML fallback.
(() => {
    function reveal() {
        document.documentElement.classList.remove("stilledev-chrome-pending");
        document.querySelector(".stilledev-site-footer")?.setAttribute("data-revealed","");
    }
    if (!window.StilledevLoader || window.StilledevLoader.done) reveal();
    else window.addEventListener("stilledev-interactive", reveal, { once:true });
})();
