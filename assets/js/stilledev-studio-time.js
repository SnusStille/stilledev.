(() => {
    const time = document.querySelector(".studio-origin");
    if (!time) return;

    const stockholm = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Stockholm", hourCycle: "h23",
        hour: "2-digit", minute: "2-digit", timeZoneName: "short"
    });
    const clock=time.querySelector("[data-local-clock]");
    let timer;

    function active() {
        return !document.hidden && document.body.classList.contains("stilledev-contact-open") &&
            !document.documentElement.hasAttribute("data-prelaunch-veil");
    }
    function update() {
        clearTimeout(timer);
        if (!active()) return;
        const now = new Date();
        if(clock) {
            clock.textContent=stockholm.format(now).slice(0,5);
            clock.dateTime=now.toISOString();
        }
        time.title = "Local time " + stockholm.format(now) + " · Studio hours Mon–Fri 09–17";
        timer = setTimeout(update, 60000 - now.getTime() % 60000);
    }

    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil"] });
    document.addEventListener("visibilitychange", update);
    update();
})();
