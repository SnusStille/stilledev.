// Light studies. One short interpolation feeds the existing WebGL passes.
// Only explicitly shared links carry the selection across page loads.
(() => {
    const control = document.querySelector(".sky-dial");
    if (!control) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const names = ["Fjord", "Eclipse", "Glacier"];
    const requested = new URLSearchParams(location.search).get("sky");
    const initial = Math.max(0, names.findIndex(name => name.toLowerCase() === requested));
    const label = control.querySelector(".sky-name");
    let frame;
    const sky = {
        index: initial, eclipse: 0, glacier: 0, pulse: 0,
        select(index, animate = true) {
            if (!Number.isInteger(index) || !names[index]) return;
            cancelAnimationFrame(frame);
            const fromE = this.eclipse, fromG = this.glacier;
            const toE = Number(index === 1), toG = Number(index === 2);
            this.index = index;
            document.documentElement.dataset.sky = names[index].toLowerCase();
            label.textContent = names[index];
            const next = names[(index + 1) % names.length];
            control.title = "Switch sky to " + next;
            control.setAttribute("aria-label", names[index] + " sky. Switch to " + next);
            const start = performance.now();
            function mix(now) {
                const f = animate && !reduce.matches ? Math.min(1, Math.max(0, (now - start) / 1350)) : 1;
                const ease = f * f * (3 - 2 * f);
                sky.eclipse = fromE + (toE - fromE) * ease;
                sky.glacier = fromG + (toG - fromG) * ease;
                sky.pulse = f === 1 ? 0 : f;
                if (f < 1) frame = requestAnimationFrame(mix);
            }
            mix(start);
        },
        next() { this.select((this.index + 1) % names.length); },
    };
    window.StilledevSky = sky;
    sky.select(initial, false);
    control.hidden = false;
    control.addEventListener("click", () => sky.next());
    for (const type of ["pointerdown","mousedown","click","keydown","keyup"]) {
        control.addEventListener(type, e => e.stopPropagation());
    }
    reduce.addEventListener("change", () => sky.select(sky.index, false));
})();
