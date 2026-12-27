// The Signal. The relief is baked, the paths of light are live. The identical
// silhouette remains when motion, canvas or the frame budget is unavailable.
(() => {
    const core = document.querySelector(".stille-core");
    if (!core) return;
    const shell = core.parentElement;
    const horizon = document.querySelector(".studio-horizon");
    const directory = document.getElementById("stilledev-contact-directory");
    const dialog = document.querySelector("#stilledev-conversation");
    const image = core.querySelector("img");
    const canvas = core.querySelector("canvas");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const conserve = navigator.connection?.saveData || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
    let near = false, decoded = false, slow = 0, active = false;
    let ctx, frame = 0, start = 0, last = 0, pointer = 0, x = 0, y = 0, reset;
    const tau = Math.PI * 2;
    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.hidden = true;
    }
    function sync() {
        const on = near && decoded && !conserve && !reduce.matches && slow < 5 &&
            !document.hidden && document.body.classList.contains("stilledev-contact-open") &&
            !document.body.matches(".stilledev-policy-open") &&
            !document.documentElement.hasAttribute("data-prelaunch-veil") &&
            !document.documentElement.hasAttribute("data-flight") && !document.querySelector("dialog[open]");
        if (active === on) return;
        active = on;
        for (const layer of [shell, horizon]) layer?.toggleAttribute("data-tide", on);
        if (on) play();
        else {
            stop();
            cancelAnimationFrame(pointer);
            pointer = 0;
        }
    }
    function render(now) {
        frame = 0;
        const t = (now - start) / 1450;
        if (!active || t >= 1) return stop();
        frame = requestAnimationFrame(render);
        if (now - last < 24) return;
        slow = last && now - last > 70 ? slow + 1 : 0;
        if (slow >= 5) { sync(); return; }
        last = now;
        const size = canvas.width;
        const response = core.dataset.signal === "sent";
        const ease = 1 - (1 - t) ** 3;
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.rotate(-.54);
        const count = size > 520 ? 420 : 190;
        ctx.globalAlpha = Math.sin(Math.PI * t) ** .65;
        for (let i = 0; i < count; ++i) {
            const a = i * 2.4 + t * (1 + i % 4 * .2);
            const seed = i % 29 / 29;
            const r = response ? .44 * ease : .46 - ease * (.37 - .33 * seed);
            const h = Math.sin(a) * .15 * r + (i % 2 - .5) * (1 - seed) * (response ? .9 * ease : .52 * (1 - ease));
            const dot = size * (.0011 + .0021 * seed);
            ctx.fillStyle = i % 6 ? "#90f9ff" : "#ffffff";
            ctx.fillRect(Math.cos(a) * r * size, h * size, dot, dot);
        }
        ctx.restore();
    }
    function play() {
        if (!active) return;
        ctx ||= canvas.getContext("2d", { alpha: true });
        if (!ctx) { slow = 5; sync(); return; }
        const n = Math.min(768, Math.round(core.clientWidth * Math.min(devicePixelRatio, 1.5)));
        if (!n) return;
        if (canvas.width !== n) canvas.width = canvas.height = n;
        canvas.hidden = false;
        start = performance.now();
        last = 0;
        if (!frame) frame = requestAnimationFrame(render);
    }
    function track(event) {
        if (!active || event.pointerType === "touch") return;
        x = 2 * event.clientX / innerWidth - 1;
        y = 2 * event.clientY / innerHeight - 1;
        if (!pointer) pointer = requestAnimationFrame(() => {
            pointer = 0;
            shell.style.setProperty("--tide-yaw", x * 14 + "deg");
            shell.style.setProperty("--tide-pitch", -y * 10 + "deg");
            horizon?.style.setProperty("--tide-drift", -x * 13 + "px");
            horizon?.style.setProperty("--tide-lift", -y * 6 + "px");
        });
    }
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerdown", event => {
        if (!active || event.target.closest?.("a,button,input,dialog")) return;
        const box = core.getBoundingClientRect();
        if (Math.hypot((event.clientX-box.left)/box.width-.5, (event.clientY-box.top)/box.height-.5) < .44) play();
    }, { passive: true, capture: true });

    // A small instance travels into the private form, above the dialog scrim.
    const heading = dialog?.querySelector(".conversation-heading");
    if (heading) {
        const beacon = document.createElement("span");
        beacon.className = "signal-mini";
        beacon.setAttribute("aria-hidden", "true");
        heading.prepend(beacon);
    }
    function phase(value) {
        clearTimeout(reset);
        for (const el of [core, dialog]) if (el) el.dataset.signal = value;
        if (value) play();
        if (value === "sent" || value === "listen") reset = setTimeout(() => phase(""), value === "sent" ? 2400 : 1400);
    }
    window.addEventListener("stilledev-signal", e => phase(e.detail));
    document.addEventListener("input", e => {
        if (e.target.matches(".contact-notify-input, form[data-mode=private] :is(input,textarea)") &&
            core.dataset.signal !== "sending") phase("listen");
    });
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil", "data-flight"] });
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["open"] });
    if (directory && window.ResizeObserver) new ResizeObserver(() => {
        if (!directory.hidden) shell.style.setProperty("--directory", directory.offsetHeight + "px");
    }).observe(directory);
    if (window.IntersectionObserver) new IntersectionObserver(([entry]) => {
        near = entry.isIntersecting;
        sync();
    }).observe(core);
    function loaded() {
        if (decoded) return;
        decoded = true;
        core.setAttribute("data-cast", "");
        sync();
    }
    function decode() {
        if (image.decode) image.decode().then(loaded, loaded);
        else loaded();
    }
    image.addEventListener("load", decode);
    if (image.complete && image.naturalWidth) decode();
    image.addEventListener("error", () => { image.src = "/assets/meta/stille-signal.svg"; }, { once: true });
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
})();
