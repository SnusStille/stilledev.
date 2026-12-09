(() => {
    if (window.StilledevContactBackdrop) return;

    const button = document.querySelector("[data-site-music]");
    if (!button) return;
    const audio = new Audio("/assets/music/ghost-cities.mp3");
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.25;

    function update(playing) {
        button.textContent = playing ? "Pause music" : "Play music";
        button.setAttribute("aria-pressed", String(playing));
        window.AppState?.set?.("Global/audioEnabled", playing);
    }

    async function toggle() {
        if (!audio.paused) {
            window.StilledevPreferences?.setMuted(true);
            audio.pause();
            return;
        }

        try {
            await audio.play();
        } catch {
            // Browsers require a user gesture and may pause on loss of the audio session.
            update(false);
            button.textContent = "Retry music";
        }
    }

    audio.addEventListener("playing", () => {
        update(true);
        window.StilledevPreferences?.setMuted(false);
    });
    audio.addEventListener("pause", () => update(false));
    audio.addEventListener("error", () => {
        update(false);
        button.textContent = "Retry music";
    });
    if (window.StilledevPreferences?.readMuted() === false) {
        document.addEventListener("click", (event) => {
            if (!button.contains(event.target) && audio.paused &&
                window.StilledevPreferences.readMuted() === false) void toggle();
        }, { once: true });
    }
    button.addEventListener("click", toggle);
    button.hidden = false;
    window.StilledevMusic = { toggle };
})();
