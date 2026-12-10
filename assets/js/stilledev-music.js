(() => {

    const oliverProfile = document.body.dataset.musicTrack === "oliver";
    const audio = new Audio(oliverProfile ? "/assets/music/oliver-luci.mp3" : "/assets/music/ghost-cities.mp3");
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.25;

    const preferences = window.StilledevPreferences;
    const positionKey = oliverProfile ? "stilledev.oliver-music-position" : "stilledev.music-position";
    const muteKey = "stilledev.session-muted";
    const environments = new Set(document.body.classList.contains("privacy-page") ? ["contact"] : []);
    let context;
    let filter;
    let seekTime;
    let suspendedForNavigation = false;

    function saved(key) {
        try {
            return sessionStorage.getItem(key);
        } catch {
            return null;
        }
    }

    function store(key, value) {
        try {
            if (value === null) sessionStorage.removeItem(key);
            else sessionStorage.setItem(key, value);
        } catch {
            // Storage can be disabled. Audio still works in this document.
        }
    }

    function restorePosition() {
        const value = Number(saved(positionKey));
        seekTime = preferences?.remembersAudio() && value > 0 ? value : undefined;
        if (seekTime !== undefined && Number.isFinite(audio.duration)) {
            audio.currentTime = seekTime % audio.duration;
            seekTime = undefined;
        }
    }

    function cutoff() {
        return environments.has("project") ? 500 : environments.has("contact") ? 1350 : 16000;
    }

    function applyEnvironment() {
        if (!filter) return;
        const now = context.currentTime;
        const parameter = filter.frequency;
        // The original project transition swept logarithmically between 16 kHz and 500 Hz over 500 ms.
        if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(now);
        else {
            const current = parameter.value;
            parameter.cancelScheduledValues(now);
            parameter.setValueAtTime(current, now);
        }
        parameter.exponentialRampToValueAtTime(cutoff(), now + 0.5);
    }

    function setEnvironment(name, active) {
        if (environments.has(name) === active) return;
        if (active) environments.add(name);
        else environments.delete(name);
        applyEnvironment();
    }

    function update(playing) {
        window.AppState?.set?.("Global/audioEnabled", playing);
        document.querySelectorAll("[data-document-music]").forEach(control => {
            control.setAttribute("aria-pressed", String(playing));
        });
    }

    async function play() {
        if (!context) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                try {
                    context = new AudioContext();
                    const nextFilter = context.createBiquadFilter();
                    nextFilter.type = "lowpass";
                    nextFilter.frequency.value = cutoff();
                    nextFilter.Q.value = 0;
                    nextFilter.connect(context.destination);
                    context.createMediaElementSource(audio).connect(nextFilter);
                    filter = nextFilter;
                } catch {
                    if (context) void context.close().catch(() => {});
                    context = undefined;
                }
            }
        }
        if (context && context.state !== "running") void context.resume().catch(() => {});
        try {
            await audio.play();
        } catch {
            update(false);
        }
    }

    function toggle() {
        if (audio.paused) return play();

        store(muteKey, "1");
        preferences?.setMuted(true);
        audio.pause();
    }

    function rememberPosition() {
        if (preferences?.remembersAudio() && Number.isFinite(audio.currentTime) && audio.currentTime > 0) {
            store(positionKey, String(audio.currentTime));
        }
    }

    restorePosition();
    audio.addEventListener("loadedmetadata", () => {
        if (seekTime !== undefined && Number.isFinite(audio.duration)) {
            audio.currentTime = seekTime % audio.duration;
            seekTime = undefined;
        }
    });
    audio.addEventListener("playing", () => {
        store(muteKey, null);
        preferences?.setMuted(false);
        update(true);
    });
    audio.addEventListener("pause", () => update(false));
    audio.addEventListener("error", () => update(false));
    window.addEventListener("stilledev-audio-preference", () => {
        if (!preferences?.remembersAudio()) {
            store(positionKey, null);
            seekTime = undefined;
        }
    });
    window.addEventListener("pagehide", () => {
        rememberPosition();
        suspendedForNavigation = !audio.paused;
        audio.pause();
    });
    window.addEventListener("pageshow", ({ persisted }) => {
        if (!persisted) return;
        restorePosition();
        if (suspendedForNavigation && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
        suspendedForNavigation = false;
    });
    document.addEventListener("click", event => {
        if (event.isTrusted && !event.target.closest("[data-document-music]") &&
            audio.paused && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
    }, { once: true });
    document.addEventListener("click", event => {
        if (event.target.closest("[data-document-music]")) void toggle();
    });
    window.StilledevMusic = { toggle, setEnvironment };
})();
