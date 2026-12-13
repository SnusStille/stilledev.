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
    let timer;

    function update() {
        clearTimeout(timer);
        if (document.hidden) return;
        const now = new Date();
        time.dateTime = now.toISOString();
        time.textContent = stockholm.format(now);
        time.parentElement.hidden = false;
        timer = setTimeout(update, 60000 - now.getTime() % 60000);
    }

    document.addEventListener("visibilitychange", update);
    update();
})();
