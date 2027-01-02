// The WebGL camera owns the scene. The type stays at native display resolution
// and uses the scene's ready signal, including on slow first visits.
(() => {
    const intro = document.querySelector("[data-home-intro]");
    const home = () => ["/", "/index.html"].includes(location.pathname);
    if (!intro || !home() || window.StilledevPolicyEntry) return;

    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const type = intro.querySelector("h1");
    const print = intro.querySelector(".light-print");
    const copy = type.textContent.trim();
    type.setAttribute("aria-label", copy);
    type.replaceChildren();
    let index = 0;
    const split = copy.indexOf(", ") + 1;
    const lines = split ? [copy.slice(0, split), copy.slice(split + 1)] : [copy];
    for (const [i, text] of lines.entries()) {
        const line = document.createElement("span");
        line.className = "intro-line";
        line.setAttribute("aria-hidden", "true");
        if (i) type.append(" ");
        for (const word of text.split(" ")) {
            const glyph = document.createElement("span");
            glyph.className = "intro-word";
            const face = document.createElement("span");
            face.textContent = glyph.dataset.type = word;
            glyph.append(face);
            glyph.style.setProperty("--spread", (3 - index) * .28 + "em");
            glyph.style.setProperty("--delay", index++ * 67 + "ms");
            if (line.childNodes.length) line.append(" ");
            line.append(glyph);
        }
        type.append(line);
    }
    let ready = false, pending = 0, visible = false, track, tilt, star;
    let consent = document.querySelector(".cookie-panel");
    let room = true;
    const atTop = () => (track?.scrollTop || 0) <= 8 && window.scrollY <= 8;
    function update() {
        const next = ready && home() && atTop() && !document.hidden &&
            !document.body.matches(".stilledev-contact-open, .stilledev-policy-open, .studio-basic-mode") &&
            !root.matches("[data-prelaunch-veil], [data-prelaunch-hold]") &&
            room;
        if (next === visible) return;
        visible = next;
        intro.inert = !visible;
        if (visible) intro.dataset.visible = "true";
        else {
            intro.removeAttribute("data-visible");
            neutral();
            star?.cancel();
        }
    }
    function start() {
        if (pending || ready) return;
        track = document.querySelector(".FXScroll");
        pending = setTimeout(() => {
            ready = true;
            update();
        }, reduced.matches ? 0 : 140);
    }
    function neutral() {
        cancelAnimationFrame(tilt);
        type.style.removeProperty("--rx");
        type.style.removeProperty("--ry");
    }
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    observer.observe(root, { attributes: true, attributeFilter: ["data-prelaunch-veil","data-prelaunch-hold"] });
    // The preference panel mounts at DOMContentLoaded, after deferred scripts.
    function fit() {
        // Keep both consent choices clear. If the panel takes most of the
        // lower third, let the headline enter after a choice has been made.
        const panel = consent && !consent.hidden && consent.getBoundingClientRect();
        const occupied = panel && panel.left < (innerWidth + type.offsetWidth) / 2 + 28;
        const floor = occupied ? Math.ceil(innerHeight - panel.top + 17) : 0;
        room = !occupied || floor + intro.offsetHeight < innerHeight * .338;
        intro.style.setProperty("--clearance", floor + "px");
        update();
    }
    function observeConsent() {
        consent = document.querySelector(".cookie-panel");
        if (consent) {
            new MutationObserver(fit).observe(consent, { attributes: true, attributeFilter: ["hidden"] });
            const sizes = new ResizeObserver(fit);
            sizes.observe(consent);
            sizes.observe(intro);
        }
        fit();
    }
    if (document.readyState === "complete") observeConsent();
    else document.addEventListener("DOMContentLoaded", observeConsent, { once: true });
    document.addEventListener("visibilitychange", update);
    document.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("popstate", update);
    window.addEventListener("pageshow", update);
    window.addEventListener("resize", fit, { passive: true });
    window.addEventListener("stilledev-scene-ready", start, { once: true });
    if (window.StilledevContact) start();

    window.addEventListener("pointermove", e => {
        if (!visible || reduced.matches || e.pointerType !== "mouse" || document.querySelector("dialog[open]")) return;
        cancelAnimationFrame(tilt);
        tilt = requestAnimationFrame(() => {
            type.style.setProperty("--rx", (e.clientY / innerHeight - .5) * -6 + "deg");
            type.style.setProperty("--ry", (e.clientX / innerWidth - .5) * 7 + "deg");
        });
    }, { passive: true });
    document.addEventListener("pointerleave", neutral);
    reduced.addEventListener("change", neutral);

    // A short tap on the emblem casts a ribbon of light through its orbit.
    // The back half is occluded by the mark. No second WebGL context or idle loop.
    let press;
    const clear = () => { press = null; };
    const radius = () => Math.min(innerHeight * .17, innerWidth * .31);
    // Observe taps before the pre-launch shield consumes the release. Never
    // cancel the event: pan and Work interactions still belong to the scene.
    const capture = { passive: true, capture: true };
    window.addEventListener("pointerdown", e => {
        clear();
        if (!visible || !e.isPrimary || e.button !== 0 ||
            e.target.closest?.("button, a, input, dialog, .cookie-panel, .stilledev-site-footer")) return;
        if (Math.hypot(e.clientX - innerWidth/2, e.clientY - innerHeight/2) < radius()) {
            press = {x: e.clientX, y: e.clientY, time: e.timeStamp, id: e.pointerId};
        }
    }, capture);
    window.addEventListener("pointercancel", clear, capture);
    window.addEventListener("blur", clear);
    window.addEventListener("pointermove", e => {
        if (press && Math.hypot(e.clientX-press.x, e.clientY-press.y) >= 10) clear();
    }, capture);
    window.addEventListener("pointerup", e => {
        if (!press || press.id !== e.pointerId) return;
        const {x,y,time} = press;
        clear();
        if (visible && home() && atTop() && e.timeStamp-time < 550 && Math.hypot(x-e.clientX, y-e.clientY) < 10) {
            window.StilledevSky?.next();
            if (!reduced.matches) orbit();
        }
    }, capture);
    function orbit() {
        star?.cancel();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const r = radius(), size = Math.min(innerWidth, r*5), scale = Math.min(devicePixelRatio, 1.65);
        canvas.width = canvas.height = Math.round(size*scale);
        canvas.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:999995;width:"+size+"px;height:"+size+"px";
        ctx.translate(canvas.width/2, canvas.height/2);
        ctx.scale(scale,scale);
        ctx.rotate(-.38);
        ctx.globalCompositeOperation = "lighter";
        document.body.append(canvas);
        let frame;
        star = { cancel() { cancelAnimationFrame(frame); canvas.remove(); star = null; } };
        const start = performance.now();
        const ember = window.StilledevSky?.index === 1;
        const flare = ctx.createRadialGradient(0,0,0,0,0,34);
        flare.addColorStop(0,"#fff");
        flare.addColorStop(.08,ember ? "#ffeed0" : "#bfffee");
        flare.addColorStop(.3,ember ? "#ffae6d55" : "#6deeff55");
        flare.addColorStop(1,"#41eaff00");
        function draw(now) {
            const t = Math.max(0,(now-start)/1840);
            if (t >= 1 || reduced.matches) return star.cancel();
            ctx.clearRect(-size,-size,size*2,size*2);
            const head = .28 + (1 - Math.pow(1-t,1.42)) * Math.PI*3.97;
            for (let i=0;i<216;i++) {
                const f = i/216, angle = head - f*4.8, z = Math.sin(angle);
                const orbit = r*(1.38+.16*t + .045*Math.cos(21*f)) / (1 - .16*z);
                const x = orbit*Math.cos(angle), y = orbit*z*(.25+.06*Math.sin(27*f));
                if (z < 0 && Math.hypot(x,y) < r) continue;
                ctx.globalAlpha = Math.min(1,t*13,(1-t)*4) * Math.pow(1-f,2) * (z < 0 ? .4 : 1);
                ctx.fillStyle = ember ? "#ffe0aa" : i%4 ? "#aaffea" : "#fcf2ca";
                ctx.beginPath();
                ctx.arc(x,y,1.85-1.1*f,0,2*Math.PI);
                ctx.fill();
                if (i%2===0) {
                    ctx.fillRect(x+Math.sin(17*i)*f*35,y+Math.cos(i)*f*31,1.5,1.5);
                }
                if (!i) {
                    ctx.save();
                    ctx.translate(x,y);
                    ctx.fillStyle = flare;
                    ctx.fillRect(-34,-34,68,68);
                    ctx.restore();
                }
            }
            frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
    }
    print.hidden = false;
    print.addEventListener("click", async () => {
        neutral();
        try {
            const { openPrints } = await import("/assets/js/stilledev-prints.js?v=2");
            if (visible) openPrints();
        } catch { print.hidden = true; }
    });
})();
