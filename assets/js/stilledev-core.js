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
    // Project the same centreline as scripts/art/signal.py just once. A
    // short highlight follows the fold instead of scattering a particle field.
    let curve;
    function project() {
        return Array.from({length: 720}, (_, i) => {
            const a = i*tau/720, r = .738+.294*Math.cos(3*a);
            const x = r*Math.cos(2*a), z = .365*Math.sin(3*a);
            const y = r*Math.sin(2*a)*Math.cos(.18) + z*Math.sin(.18);
            return [.5 + (x*Math.cos(.36)-y*Math.sin(.36))/2.76,
                    .5 - (x*Math.sin(.36)+y*Math.cos(.36))/2.76, z];
        });
    }
    function render(now) {
        frame = 0;
        const t = (now - start) / 980;
        if (!active || t >= 1) return stop();
        frame = requestAnimationFrame(render);
        if (now - last < 15) return;
        slow = last && now - last > 70 ? slow + 1 : 0;
        if (slow >= 5) { sync(); return; }
        last = now;
        const size = canvas.width;
        const response = core.dataset.signal === "sent";
        const length = size > 520 ? 96 : 56;
        const head = Math.floor((response ? 1-t : t)*curve.length);
        const intensity = Math.min(1, t*8, (1-t)*5);
        ctx.clearRect(0,0,size,size);
        ctx.fillStyle = response ? "#aeffde" : "#dcffff";
        for (let i=0; i<length; i++) {
            const [px,py,z] = curve[(head+(response?i:-i)+720)%720];
            const glow = (1-i/length)**2;
            ctx.globalAlpha = intensity*glow*(.68+z*.8);
            const d = size*(.0028+.003*glow);
            ctx.fillRect(px*size-d/2,py*size-d/2,d,d);
        }
    }
    function play() {
        if (!active) return;
        ctx ||= canvas.getContext("2d", { alpha: true });
        if (!ctx) { slow = 5; sync(); return; }
        const n = Math.min(768, Math.round(core.clientWidth * Math.min(devicePixelRatio, 1.5)));
        if (!n) return;
        if (canvas.width !== n) canvas.width = canvas.height = n;
        curve ||= project();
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
            shell.style.setProperty("--tide-yaw", x * 8 + "deg");
            shell.style.setProperty("--tide-pitch", -y * 6 + "deg");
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
        else if (frame) stop();
        if (value === "sent" || value === "listen") reset = setTimeout(() => phase(""), value === "sent" ? 2400 : 1400);
    }
    window.addEventListener("stilledev-signal", e => phase(e.detail));
    // Focus is sufficient. Never observe a keystroke or restart on every edit.
    document.addEventListener("focusin", e => {
        if (e.target.matches(".contact-notify-input, form[data-mode=private] :is(input,textarea)") &&
            !["sending","sent"].includes(core.dataset.signal)) phase("listen");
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
