// Travis Scott — THANK GOD. Each surface follows the same transport, including the 3D scenes.
(() => {
    if (window.StilledevMusic) return;
    const audio = new Audio();
    audio.preload = "none";
    audio.loop = true;
    audio.src = "/assets/music/Travis%20Scott%20-%20THANK%20GOD%20(Official%20Audio).mp3";
    const prefs = window.StilledevPreferences;
    const positionKey = "stilledev.music-position:thank-god";
    const muteKey = "stilledev.session-muted";
    const handoffKey = "stilledev.music-handoff";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const environments = new Set(document.body.classList.contains("privacy-page") ? ["contact"] : []);
    const read = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
    function store(key, value) {
        try {
            if (value === null) sessionStorage.removeItem(key);
            else sessionStorage.setItem(key, value);
        } catch { /* Still usable without storage. */ }
    }
    const arriving = read(handoffKey) === "1";
    store(handoffKey, null);
    let muted = read(muteKey) === "1" || prefs?.readMuted() === true;
    let context, filter, gain, source, ducked = false, requested = false, playing = false;
    let analyser, bins, lastSample = -1, energy = 0;
    let animation = 0, pendingPause, generation = 0;
    const surface = document.body.dataset.audioSurface;
    const level = () => ducked ? .031 : .18;
    const cutoff = () => environments.has("project") ? 5200 : environments.has("contact") ? 3400 : 17500;
    function ramp(to, seconds) {
        if (!gain) { audio.volume = to; return; }
        const now = context.currentTime, p = gain.gain;
        if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now);
        else { p.cancelScheduledValues(now); p.setValueAtTime(p.value, now); }
        p.linearRampToValueAtTime(to, now + seconds);
    }
    function route() {
        if (context) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        try {
            context = new Ctx();
            filter = context.createBiquadFilter();
            filter.frequency.value = cutoff();
            filter.Q.value = 0;
            gain = context.createGain();
            gain.gain.value = 0;
            filter.connect(gain).connect(context.destination);
            source = context.createMediaElementSource(audio);
            source.connect(filter);
            // Analyse a parallel tap so visual effects never change the audio mix.
            if (context.createAnalyser) {
                analyser = context.createAnalyser();
                analyser.fftSize = 1024;
                analyser.smoothingTimeConstant = .58;
                bins = new Uint8Array(analyser.frequencyBinCount);
                source.connect(analyser);
            }
            audio.volume = 1;
        } catch {
            context?.close().catch(()=>{});
            context = gain = filter = undefined;
        }
    }
    function setEnvironment(name, active) {
        if (environments.has(name) === active) return;
        if (active) environments.add(name);
        else environments.delete(name);
        if (filter) filter.frequency.setTargetAtTime(cutoff(), context.currentTime, .14);
    }
    function setDucked(on) {
        ducked = !!on;
        if (requested && playing) ramp(level(), ducked ? .14 : .38);
    }
    // Follow the recording directly, including tempo changes and quiet passages.
    function pulse() {
        if (!playing || !analyser || reduced.matches || document.hidden || muted || audio.paused) return 0;
        const now = context.currentTime;
        if (now - lastSample >= 1/30) {
            lastSample = now;
            analyser.getByteFrequencyData(bins);
            const bass = (bins[1] + bins[2] + bins[3]) / 765;
            energy = Math.pow(bass, 4);
        }
        return energy;
    }
    function animate() {
        animation = 0;
        if (!playing || reduced.matches || document.hidden) return;
        const wave = document.querySelector("[data-sound-wave]");
        if (!wave || wave.closest("[hidden]")) return;
        const phase = audio.currentTime * Math.PI * 2;
        const strength = pulse();
        for (let i=0; i<wave.children.length; i++) {
            const amp = .22 + .44 * Math.abs(Math.sin(phase*1.5+i*1.26)) + .34*strength;
            wave.children[i].style.transform = "scaleY(" + amp.toFixed(2) + ")";
        }
        animation = requestAnimationFrame(animate);
    }
    document.addEventListener("studio-menu-change", () => {
        cancelAnimationFrame(animation);
        animate();
    });
    function update(on) {
        playing = on;
        window.AppState?.set?.("Global/audioEnabled", on);
        document.querySelectorAll("[data-document-music],[data-portfolio-sound]").forEach(b => {
            b.setAttribute("aria-pressed", String(on));
        });
        window.dispatchEvent(new CustomEvent("stilledev-music-state", {detail:on}));
        cancelAnimationFrame(animation);
        animate();
    }
    function remember() {
        if (prefs?.remembersAudio() && audio.currentTime > 0) store(positionKey, audio.currentTime);
    }
    function restore() {
        const last = Number(read(positionKey));
        if (prefs?.remembersAudio() && last > 0 && last < audio.duration) audio.currentTime = last;
    }
    audio.addEventListener("loadedmetadata", restore, {once:true});
    function blockedByVideo() {
        return [...document.querySelectorAll("video[controls]")].some(v=>!v.paused && !v.ended && !v.muted && v.volume>0);
    }
    async function play() {
        if (muted || requested || document.hidden || blockedByVideo()) return;
        const attempt = ++generation;
        requested = true;
        clearTimeout(pendingPause);
        route();
        if (context?.state !== "running" && context) context.resume().catch(()=>{});
        if (!gain) audio.volume = level();
        try {
            await audio.play();
            if (attempt !== generation) return;
            if (context && context.state !== "running") await context.resume();
            if (attempt !== generation) return;
            ramp(level(), .54);
            update(true);
        } catch {
            if (attempt === generation) { requested = false; audio.pause(); update(false); }
        }
    }
    function stop(instant) {
        ++generation;
        requested = false;
        clearTimeout(pendingPause);
        remember();
        update(false);
        if (instant) { audio.pause(); ramp(0,0); }
        else { ramp(0,.15); pendingPause = setTimeout(()=>audio.pause(),165); }
    }
    function toggle() {
        muted = requested;
        prefs?.setMuted(muted);
        store(muteKey, muted ? "1" : null);
        if (muted) stop(false);
        else return play();
    }
    audio.addEventListener("pause", ()=>{ if (audio.paused && requested) {requested=false;update(false);} });
    let suspended = false;
    function visibility() {
        if (document.hidden || blockedByVideo()) {
            if (requested) { suspended=true; stop(true); }
        } else if (suspended) { suspended=false; void play(); }
    }
    document.addEventListener("visibilitychange",visibility);
    for(const type of ["play","pause","ended","volumechange"]) {
        document.addEventListener(type, ev=>{if(ev.target instanceof HTMLVideoElement) visibility();},true);
    }
    window.addEventListener("pagehide",()=>{
        if (suspended || requested) store(handoffKey,"1");
        suspended ||= requested;
        stop(true);
    });
    window.addEventListener("pageshow",e=>{ if(e.persisted){ restore();visibility(); } });
    window.addEventListener("stilledev-audio-preference",()=>{
        if (!prefs?.remembersAudio()) store(positionKey,null);
    });
    reduced.addEventListener?.("change",()=>{cancelAnimationFrame(animation);animate();});
    // A direct visit to the workspace stays quiet until Sound is selected.
    const optedIn = () => arriving || (prefs?.remembersAudio() && prefs.readMuted() === false);
    document.addEventListener("click", event => {
        if (event.target.closest?.("[data-document-music]")) { void toggle(); return; }
        // Browsers can defer Web Audio across a navigation until the next gesture.
        if (event.isTrusted && requested && context && context.state !== "running")
            context.resume().catch(()=>{});
        if (!event.isTrusted || muted || requested || event.target.closest?.("[data-portfolio-sound], video[controls], [aria-label='Toggle Audio' i]")) return;
        if (!surface || optedIn()) void play();
    });
    window.StilledevMusic = { toggle, setEnvironment, setDucked, pulse, play, isPlaying:()=>playing };
    if (optedIn() && !muted) void play();
})();
