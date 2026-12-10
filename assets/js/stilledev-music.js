(() => {

    const oliverProfile = document.body.dataset.musicTrack === "oliver";
    const usePlaylist = !oliverProfile;

    // nocopyrightsounds: the single uploaded compilation, looped.
    // Tracks whose files are missing are skipped automatically.
    const SONGS = [
        { title: "Alan Walker - Top 5 Best Songs 2023", src: "/assets/music/Alan Walker - Top 5 Best Songs 2023.mp3" },
    ];

    const singleSrc = oliverProfile ? "/assets/music/oliver-luci.mp3" : SONGS[0].src;
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = 0.25;

    const preferences = window.StilledevPreferences;
    const basePositionKey = oliverProfile ? "stilledev.oliver-music-position" : "stilledev.music-position";
    const muteKey = "stilledev.session-muted";
    const environments = new Set(document.body.classList.contains("privacy-page") ? ["contact"] : []);
    let context;
    let filter;
    let seekTime;
    let suspendedForNavigation = false;
    let currentSrc = singleSrc;

    // --- Playlist state (main site only) ---
    let order = [];
    let position = 0;
    let consecutiveErrors = 0;

    function shuffled(list) {
        const copy = [...list];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function currentSong() {
        return SONGS[order[position]];
    }

    function positionKeyFor(src) {
        return usePlaylist ? `${basePositionKey}:${src}` : basePositionKey;
    }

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

    function isMuted() {
        return saved(muteKey) === "1" || preferences?.readMuted() === true;
    }

    function restorePosition(src) {
        const value = Number(saved(positionKeyFor(src)));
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
            // A newer track may already be playing (e.g. after skipping a
            // missing file). Only report stopped if nothing is playing.
            if (audio.paused) update(false);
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
            store(positionKeyFor(currentSrc), String(audio.currentTime));
        }
    }

    function loadTrack(nextPosition, { autoplay = false } = {}) {
        if (!usePlaylist) return;
        rememberPosition();
        position = ((nextPosition % order.length) + order.length) % order.length;
        const song = currentSong();
        currentSrc = song.src;
        audio.src = song.src;
        restorePosition(song.src);
        if (autoplay) void play();
    }

    if (usePlaylist) {
        order = shuffled(SONGS.map((_, index) => index));
        position = Math.floor(Math.random() * order.length);
        audio.loop = false;
        currentSrc = currentSong().src;
        audio.src = currentSrc;
        restorePosition(currentSrc);
    } else {
        audio.loop = true;
        audio.src = singleSrc;
        restorePosition(singleSrc);
    }

    audio.addEventListener("loadedmetadata", () => {
        if (seekTime !== undefined && Number.isFinite(audio.duration)) {
            audio.currentTime = seekTime % audio.duration;
            seekTime = undefined;
        }
    });
    audio.addEventListener("playing", () => {
        consecutiveErrors = 0;
        store(muteKey, null);
        preferences?.setMuted(false);
        update(true);
    });
    audio.addEventListener("pause", () => update(false));
    audio.addEventListener("ended", () => {
        if (usePlaylist) loadTrack(position + 1, { autoplay: true });
    });
    audio.addEventListener("error", () => {
        if (usePlaylist && !isMuted()) {
            consecutiveErrors += 1;
            // Allow a full cycle through the list before giving up, so a
            // playable track is always reached even if it is last in order.
            if (consecutiveErrors <= order.length) {
                loadTrack(position + 1, { autoplay: true });
                return;
            }
        }
        update(false);
    });
    window.addEventListener("stilledev-audio-preference", () => {
        if (!preferences?.remembersAudio()) {
            store(basePositionKey, null);
            SONGS.forEach(song => store(positionKeyFor(song.src), null));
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
        restorePosition(currentSrc);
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
