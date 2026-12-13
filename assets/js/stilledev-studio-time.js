(() => {
    const time = document.querySelector("[data-studio-time]");
    if (!time) return;

    const stockholm = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Stockholm",
        hourCycle: "h23",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short"
    });
    const stockholmHour = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Stockholm",
        hourCycle: "h23",
        hour: "2-digit"
    });
    const phase = document.querySelector("[data-studio-phase]");
    let timer;

    function update() {
        clearTimeout(timer);
        if (document.hidden) return;
        const now = new Date();
        time.dateTime = now.toISOString();
        time.textContent = stockholm.format(now);
        if (phase) {
            // A small sun or moon rather than another word. The studio's clock
            // already says the time; this says whether Gothenburg is awake,
            // which is the part a visitor in another timezone cannot guess.
            const hour = Number(stockholmHour.format(now));
            const day = hour >= 7 && hour < 17;
            phase.textContent = day ? "☀" : "☾";
            phase.title = day ? "Daylight in Gothenburg" : "After dark in Gothenburg";
        }
        time.parentElement.hidden = false;
        timer = setTimeout(update, 60000 - now.getTime() % 60000);
    }

    document.addEventListener("visibilitychange", update);
    update();
})();
