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

})();
