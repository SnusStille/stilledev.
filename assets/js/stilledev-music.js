(() => {

    const oliverProfile = document.body.dataset.musicTrack === "oliver";
    const usePlaylist = !oliverProfile;

    // The named track. The file is dropped into assets/music by the owner;
    // until it is there the engine falls back to the known-good recording
    // below rather than retrying a missing URL.
    const SONGS = [{ title: "Stilledev — Tropic Love", src: "/assets/music/tropic-love.mp3" }];
    const FALLBACK_SRC = "/assets/music/stilledev-after-hours.mp3";

    const TARGET_VOLUME = 0.25;
    // The profile page has always carried the After Hours cut; only the
    // studio playlist is retargeted to the new track.
    const singleSrc = oliverProfile ? FALLBACK_SRC : SONGS[0].src;
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = 0;

    // Every page load is a fresh audio element, so "smooth" between documents
    // means: fade the volume down before navigating away and back up on arrival.
    let fadeToken = 0;
    let arriving = false;
    try {
        arriving = sessionStorage.getItem("stilledev.music-handoff") === "1";
        sessionStorage.removeItem("stilledev.music-handoff");
    } catch {}

    function fadeVolume(to, duration = 600, done) {
        const token = ++fadeToken;
        const from = audio.volume;
        if (!duration) {
            audio.volume = to;
            done?.();
            return;
        }
        const start = performance.now();
        const step = now => {
            if (token !== fadeToken) return;
            const t = Math.min(1, (now - start) / duration);
            audio.volume = from + (to - from) * (t * t * (3 - 2 * t));
            if (t < 1) requestAnimationFrame(step);
            else done?.();
        };
        requestAnimationFrame(step);
    }

    const preferences = window.StilledevPreferences;
    const basePositionKey = oliverProfile ? "stilledev.oliver-music-position" : "stilledev.music-position";
    const muteKey = "stilledev.session-muted";
    const environments = new Set(document.body.classList.contains("privacy-page") ? ["contact"] : []);
    let context;
    let filter;
    let seekTime;
    let suspendedForNavigation = false;
    let speechDucked = false;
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

    const desiredVolume = () => speechDucked ? TARGET_VOLUME * 0.18 : TARGET_VOLUME;

    // Temporary speech ducking is deliberately memory-only: it neither mutes
    // nor changes the visitor's saved audio preference, and never starts audio.
    function setDucked(active) {
        const next = Boolean(active);
        if (speechDucked === next) return;
        speechDucked = next;
        if (!audio.paused) fadeVolume(desiredVolume(), next ? 160 : 450);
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
        if (arriving && filter) {
            // Opening up the low-pass gives the new page its own little reveal.
            arriving = false;
            const now = context.currentTime;
            const parameter = filter.frequency;
            parameter.cancelScheduledValues(now);
            parameter.setValueAtTime(900, now);
            parameter.exponentialRampToValueAtTime(cutoff(), now + 1.2);
        }
        audio.volume = 0;
        try {
            await audio.play();
            fadeVolume(desiredVolume(), speechDucked ? 160 : 900);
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
        fadeVolume(0, 220, () => audio.pause());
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
        // One track on the list means it loops: let the element do the repeat
        // so the seam is gapless instead of a reloaded source.
        audio.loop = order.length === 1;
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
    let usingFallback = false;
    audio.addEventListener("error", () => {
        if (isMuted() || usingFallback) {
            update(false);
            return;
        }
        // A one-track list would otherwise reload the same missing URL on
        // every error; skip the cycle and go to the known-good recording.
        if (usePlaylist && order.length > 1) {
            consecutiveErrors += 1;
            // Allow a full cycle through the list before giving up, so a
            // playable track is always reached even if it is last in order.
            if (consecutiveErrors <= order.length) {
                loadTrack(position + 1, { autoplay: true });
                return;
            }
        }
        usingFallback = true;
        currentSrc = FALLBACK_SRC;
        audio.src = FALLBACK_SRC;
        restorePosition(FALLBACK_SRC);
        audio.loop = true;
        void play();
    });
    window.addEventListener("stilledev-audio-preference", () => {
        if (!preferences?.remembersAudio()) {
            store(basePositionKey, null);
            SONGS.forEach(song => store(positionKeyFor(song.src), null));
            seekTime = undefined;
        }
    });
    let navigating = false;
    window.addEventListener("pagehide", () => {
        rememberPosition();
        suspendedForNavigation = !audio.paused;
        audio.pause();
    });
    window.addEventListener("pageshow", ({ persisted }) => {
        if (!persisted) return;
        navigating = false;
        restorePosition(currentSrc);
        if (suspendedForNavigation && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
        suspendedForNavigation = false;
    });
    // Fade the music out, then let the browser navigate: the next page picks
    // the handoff up and fades back in.
    function handoff(url) {
        if (navigating) return;
        navigating = true;
        rememberPosition();
        try {
            sessionStorage.setItem("stilledev.music-handoff", "1");
        } catch {}
        let sent = false;
        const navigate = () => {
            if (sent) return;
            sent = true;
            clearTimeout(deadline);
            location.assign(url);
        };
        // The deadline covers a stalled animation without starting a second navigation.
        const deadline = setTimeout(navigate, 420);
        fadeVolume(0, 260, navigate);
    }

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest?.("a[href]");
        if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
        let url;
        try {
            url = new URL(link.href, location.href);
        } catch {
            return;
        }
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.search === location.search) return;
        // Only true document navigations. In-scene routes such as /?contact=1
        // and the policy overlay must keep their own handlers.
        const pages = ["/", "/oliver-stille", "/oliver-stille/basic", "/privacy/read", "/work"];
        if (url.search || !pages.includes(url.pathname.replace(/\.html$/, ""))) return;
        if (audio.paused) return;
        event.preventDefault();
        event.stopPropagation();
        handoff(url.href);
    }, true);

    document.addEventListener("click", event => {
        if (event.isTrusted && !event.target.closest("[data-document-music]") &&
            audio.paused && saved(muteKey) !== "1" && preferences?.readMuted() !== true) void play();
    }, { once: true });
    document.addEventListener("click", event => {
        if (event.target.closest("[data-document-music]")) void toggle();
    });
    // The media clock also follows seeking and background-tab suspension.
    function pulse() {
        if(audio.paused || audio.muted || audio.volume<.01) return 0;
        return Math.exp(-5*((audio.currentTime*2.4)%2));
    }
    window.StilledevMusic = { toggle, setEnvironment, setDucked, pulse };
})();
