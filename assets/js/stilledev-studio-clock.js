/**
 * Swedish studio clock.
 *
 * Shows the current time in Gothenburg and what Oliver is most likely doing,
 * so visitors can tell whether it is the middle of the night here. Works for
 * the fixed corner clock on the studio page and the inline clock on the
 * profile and contact pages.
 */
(() => {
    const targets = [...document.querySelectorAll("[data-studio-clock]")];
    if (!targets.length) return;

    const zone = "Europe/Stockholm";
    const timeFormat = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
    const partFormat = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        weekday: "short",
        hour12: false,
    });

    const STATES = [
        { state: "asleep", from: 23, to: 7, label: "probably asleep" },
        { state: "morning", from: 7, to: 10, label: "starting the day" },
        { state: "desk", from: 10, to: 18, label: "at the desk", weekdaysOnly: true },
        { state: "evening", from: 18, to: 23, label: "winding down" },
    ];

    const describe = date => {
        const parts = partFormat.formatToParts(date);
        const hour = Number(parts.find(part => part.type === "hour").value) % 24;
        const weekday = parts.find(part => part.type === "weekday").value;
        const isWeekend = weekday === "Sat" || weekday === "Sun";

        const match = STATES.find(entry => {
            if (entry.weekdaysOnly && isWeekend) return false;
            return entry.from < entry.to
                ? hour >= entry.from && hour < entry.to
                : hour >= entry.from || hour < entry.to;
        });

        return {
            time: timeFormat.format(date),
            state: match ? match.state : "weekend",
            label: match ? match.label : "off for the weekend",
        };
    };

    const render = () => {
        const now = new Date();
        const { time, state, label } = describe(now);

        targets.forEach(target => {
            const timeEl = target.querySelector("[data-clock-time]");
            const stateEl = target.querySelector("[data-clock-state]");
            if (timeEl) timeEl.textContent = time;
            if (stateEl) stateEl.textContent = label;
            target.dataset.state = state;
            target.hidden = false;
            target.dataset.ready = "true";
            target.setAttribute("title", `It is ${time} in Gothenburg, Sweden. Oliver is ${label}.`);
        });
    };

    render();

    let timer = 0;
    const start = () => {
        window.clearInterval(timer);
        timer = window.setInterval(render, 10000);
    };

    start();

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            window.clearInterval(timer);
            return;
        }
        render();
        start();
    });
})();
