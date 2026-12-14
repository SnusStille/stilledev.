(() => {
    const time = document.querySelector("[data-studio-time]");
    if (!time) return;

    const stockholm = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Stockholm", hourCycle: "h23",
        hour: "2-digit", minute: "2-digit", timeZoneName: "short"
    });
    const stockholmHour = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Stockholm", hourCycle: "h23", hour: "2-digit"
    });
    const phase = document.querySelector("[data-studio-phase]");
    let timer;

    function active() {
        return !document.hidden && document.body.classList.contains("stilledev-contact-open") &&
            !document.documentElement.hasAttribute("data-prelaunch-veil");
    }
    function update() {
        clearTimeout(timer);
        if (!active()) { time.parentElement.hidden = true; return; }
        const now = new Date();
        time.dateTime = now.toISOString();
        time.textContent = stockholm.format(now);
        if (phase) {
            const hour = Number(stockholmHour.format(now));
            const day = hour >= 7 && hour < 17;
            phase.textContent = day ? "☀" : "☾";
            phase.title = day ? "Daytime in Gothenburg" : "After dark in Gothenburg";
        }
        time.parentElement.hidden = false;
        timer = setTimeout(update, 60000 - now.getTime() % 60000);
    }

    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil"] });
    document.addEventListener("visibilitychange", update);
    update();
})();
