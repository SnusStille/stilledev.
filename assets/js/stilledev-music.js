(() => {
    if (window.StilledevContactBackdrop) return;

    const audio = new Audio("/assets/music/ghost-cities.mp3");
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.25;

    function update(playing) {
        window.AppState?.set?.("Global/audioEnabled", playing);
    }

    async function play() {
        try {
            await audio.play();
        } catch {
            // If playback is blocked, the next press on the existing music control can retry it.
            update(false);
        }
    }

    function toggle() {
        if (audio.paused) return play();

        window.StilledevPreferences?.setMuted(true);
        audio.pause();
    }

    audio.addEventListener("playing", () => {
        update(true);
        window.StilledevPreferences?.setMuted(false);
    });
    audio.addEventListener("pause", () => update(false));
    audio.addEventListener("error", () => update(false));
    document.addEventListener("click", event => {
        if (event.isTrusted && audio.paused &&
            window.StilledevPreferences?.readMuted() !== true) void play();
    }, { once: true });
    window.StilledevMusic = { toggle };
})();
