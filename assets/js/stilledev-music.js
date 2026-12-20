// Neon Ferry. Each surface follows the same transport, including the 3D scenes.
(() => {
    if (window.StilledevMusic) return;
    const audio = new Audio();
    audio.preload = "none";
    audio.loop = true;
    audio.src = "/assets/music/neon-ferry.mp3";
    const prefs = window.StilledevPreferences;
    const positionKey = "stilledev.music-position:neon-ferry";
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
    // This is the actual syncopated kick pattern. The quiet bridges have no kick.
    const beats = [[0,1.75,2.5],[0,1.5,2.75,3.5],[0,.75,2.5,3.25],[0,1.75,2.5,3.75]];
    const pickup = [0,1.5], verse = [0,2.5];
    function pulse() {
        if (!playing || reduced.matches || document.hidden || muted || audio.paused) return 0;
        const beat = audio.currentTime / .625;
        const bar = Math.floor(beat / 4) % 40;
        if (bar < 2 || (bar >= 16 && bar < 20) || bar >= 38) return 0;
        const pattern = [3,15,23,35,37].includes(bar) ? pickup :
            ((bar >= 4 && bar < 12) || (bar >= 24 && bar < 36)) ? beats[bar%4] : verse;
        const phase = beat % 4;
        let i = pattern.length - 1;
        while (i && phase < pattern[i]) i--;
        return Math.exp(-7 * (phase - pattern[i])) * (i ? .8 : 1);
    }
    function animate() {
        animation = 0;
        if (!playing || reduced.matches || document.hidden) return;
        const wave = document.querySelector("[data-sound-wave]");
        if (!wave) return;
        const phase = audio.currentTime * Math.PI / .625;
        const strength = pulse();
        for (let i=0; i<wave.children.length; i++) {
            const amp = .22 + .44 * Math.abs(Math.sin(phase*1.5+i*1.26)) + .34*strength;
            wave.children[i].style.transform = "scaleY(" + amp.toFixed(2) + ")";
        }
        animation = requestAnimationFrame(animate);
    }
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
        if (prefs?.remembersAudio() && last > 0 && last < 100) audio.currentTime = last;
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
