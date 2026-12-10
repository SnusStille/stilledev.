(() => {

    if (document.body.dataset.musicTrack === "inherited") return;
    const oliverProfile = document.body.dataset.musicTrack === "oliver";
    const audio = new Audio(oliverProfile ? "/assets/music/oliver-luci.mp3" : "/assets/music/ghost-cities.mp3");
    const portfolioAudio = new Audio("/assets/music/oliver-luci.mp3");
    audio.preload = "none";
    audio.loop = true;
    audio.volume = 0.25;
    portfolioAudio.preload = "none";
    portfolioAudio.loop = true;
    portfolioAudio.volume = 0.2;

    const preferences = window.StilledevPreferences;
    const positionKey = oliverProfile ? "stilledev.oliver-music-position" : "stilledev.music-position";
    const muteKey = "stilledev.session-muted";
    const environments = new Set(document.body.classList.contains("privacy-page") ? ["contact"] : []);
    let context;
    let filter;
    let sceneGain;
    let portfolioGain;
    let portfolioActive = false;
    let portfolioReady = false;
    let foregroundMedia = false;
    let pausePortfolioTimer;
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

    function mix() {
        const usePortfolio = portfolioActive && portfolioReady;
        const nextScene = foregroundMedia || usePortfolio ? 0 : 1;
        const nextPortfolio = foregroundMedia || !usePortfolio ? 0 : 1;
        if (sceneGain && portfolioGain) {
            const now = context.currentTime;
            for (const [gain, target] of [[sceneGain.gain, nextScene], [portfolioGain.gain, nextPortfolio]]) {
                if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
                else {
                    gain.cancelScheduledValues(now);
                    gain.setValueAtTime(gain.value, now);
                }
                gain.linearRampToValueAtTime(target, now + 1.25);
            }
        } else {
            audio.volume = nextScene * .25;
            portfolioAudio.volume = nextPortfolio * .2;
        }
    }

    function setPortfolio(active) {
        clearTimeout(pausePortfolioTimer);
        portfolioActive = active;
        foregroundMedia = false;
        if (active && !audio.paused) void portfolioAudio.play().catch(() => {});
        mix();
        if (!active) {
            pausePortfolioTimer = setTimeout(() => { if (!portfolioActive) portfolioAudio.pause(); }, 1300);
        }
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
                    sceneGain = context.createGain();
                    portfolioGain = context.createGain();
                    sceneGain.gain.value = 1;
                    portfolioGain.gain.value = 0;
                    nextFilter.connect(sceneGain).connect(context.destination);
                    context.createMediaElementSource(audio).connect(nextFilter);
                    context.createMediaElementSource(portfolioAudio).connect(portfolioGain).connect(context.destination);
                    filter = nextFilter;
                } catch {
                    if (context) void context.close().catch(() => {});
                    context = undefined;
                }
            }
        }
        if (context && context.state !== "running") void context.resume().catch(() => {});
        if (portfolioActive) void portfolioAudio.play().catch(() => { mix(); });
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
        portfolioAudio.pause();
    }

    function activate() {
        if (audio.paused && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
    }

    function rememberPosition() {
        if (preferences?.remembersAudio() && Number.isFinite(audio.currentTime) && audio.currentTime > 0) {
            store(positionKey, String(audio.currentTime));
        }
    }

    restorePosition();
    portfolioAudio.addEventListener("playing", () => { portfolioReady = true; mix(); });
    for (const event of ["pause", "error", "waiting"]) {
        portfolioAudio.addEventListener(event, () => { portfolioReady = false; mix(); });
    }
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
        portfolioAudio.pause();
    });
    window.addEventListener("pageshow", ({ persisted }) => {
        if (!persisted) return;
        restorePosition();
        if (suspendedForNavigation && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
        suspendedForNavigation = false;
    });
    document.addEventListener("click", event => {
        if (event.isTrusted && !event.target.closest("[data-document-music]")) activate();
    }, { once: true });
    document.addEventListener("click", event => {
        if (event.target.closest("[data-document-music]")) void toggle();
    });
    window.StilledevMusic = {
        toggle, activate, setEnvironment, setPortfolio,
        isPlaying: () => !audio.paused,
        setForegroundMedia(playing) { foregroundMedia = playing; mix(); },
    };
})();
