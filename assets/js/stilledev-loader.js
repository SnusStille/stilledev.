// The same dial follows the landing scene's AssetLoader and Labs' resource queue.
(() => {
    const labs = document.body.hasAttribute("data-stilledev-labs-document");
    const el = document.getElementById("studio-dawn");
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const name = labs ? "Labs" : "Stilledev";
    let rays = "", stars = "";
    // A continuous caustic across the viewport. Only the group is animated.
    for (let i=0;i<32;i++) {
        const d = i-16;
        rays += '<path d="M-20 '+(490+d*6)+' C330 '+(510+d*2)+' 390 '+(130-d*5)+' 738 '+(340+d*.55)+
            ' S1120 '+(166+d*4)+' 1460 '+(202-d*5)+'" opacity="'+(.09+.33*Math.exp(-Math.abs(d)*.4))+'"/>';
    }
    for (let i=1;i<=128;i++) {
        stars += '<circle cx="'+(i*971%1440)+'" cy="'+(i*i*73%680)+'" r="'+(i%8===1?1.35:.68)+'" opacity="'+(.18+(i*29%60)/100)+'"/>';
    }
    el.innerHTML = `<svg class="dawn-sky" viewBox="0 0 1440 680" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="tide"><stop stop-color="#338794"/><stop offset=".29" stop-color="#6dfbe6"/>
          <stop offset=".5" stop-color="#cafaff"/><stop offset=".76" stop-color="#7090ff"/><stop offset="1" stop-color="#5543ab"/></linearGradient></defs>
        <g fill="#ccfaff">${stars}</g>
        <g class="dawn-rays" fill="none" stroke="url(#tide)" stroke-width="1">${rays}</g>
        </svg>
        <div class="dawn-orbit" aria-hidden="true">
          <div class="dawn-plane"></div><div class="dawn-plane"></div>
          <svg viewBox="0 0 200 200" fill="none">
            <circle cx="100" cy="100" r="95" stroke="#92e2ee54" stroke-width="4" stroke-dasharray=".8 4.174"/>
            <circle cx="100" cy="100" r="88" stroke="#bce9f92b" stroke-width=".6"/>
            <circle class="dawn-arc" cx="100" cy="100" r="88" stroke="#bdfff6" stroke-width="1.5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 100 100)"/>
          </svg>
          <img alt="" src="/assets/meta/stilledev.svg" width="128" height="128">
        </div>
        <div class="dawn-info"><b>${name}</b><span>0%</span></div>`;
    const digits = el.querySelector("span");
    const arc = el.querySelector(".dawn-arc");
    let last = -1, done = false;
    function set(value) {
        const n = Math.round(Math.min(1,Math.max(0,value))*100);
        if (!Number.isFinite(n) || n<=last || done) return;
        last=n;
        if (started) arm();
        digits.textContent = n+"%";
        el.setAttribute("aria-valuenow",n);
        arc.setAttribute("stroke-dashoffset",String(100-n));
    }
    let timer, parked = false, started = false, release, removal;
    function remove() {
        clearTimeout(removal);
        el.remove();
        release?.();
        release = null;
    }
    function finish(success = true) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (success) {
            digits.textContent = "100%";
            el.setAttribute("aria-valuenow","100");
            arc.setAttribute("stroke-dashoffset","0");
        }
        document.body.classList.remove("is-loading");
        release = window.StilledevMotion?.ready();
        el.classList.add("dawn-ready");
        el.setAttribute("aria-hidden","true");
        window.dispatchEvent(new Event("stilledev-interactive"));
        if (!success || reduced.matches || el.hidden || document.hidden) return remove();
        el.addEventListener("transitionend", e => {
            if (e.target===el && e.propertyName==="opacity") remove();
        });
        removal = setTimeout(remove, 490);
    }
    function fail() {
        if (done) return;
        if (labs) {
            const id = location.pathname.match(/^\/oliver-stille\/project\/([a-z0-9-]+)\/?$/)?.[1];
            location.replace("/oliver-stille/basic" + (id ? "#"+id : ""));
        } else {
            window.studioBasicView?.();
        }
        finish(false);
    }
    // A stalled request is not successful completion. Restart the watchdog
    // only on actual progress and never count time in the background.
    function arm() {
        clearTimeout(timer);
        if (!document.hidden && !parked && !done) timer = setTimeout(fail,15000);
    }
    function begin() {
        if (done || started) return;
        started = true;
        parked = false;
        el.hidden = false;
        window.StilledevMotion?.loading();
        set(0);
    }
    window.StilledevLoader = {
        set, begin, finish, fail,
        park() { clearTimeout(timer); parked = true; },
        get done() { return done; }
    };
    if (labs && location.pathname.startsWith("/oliver-stille/project/")) {
        el.hidden=true;
        document.body.classList.remove("is-loading");
        arm(); // A direct project still needs its application bundle.
    } else begin();
    if (document.body.classList.contains("studio-basic-mode")) finish(false);
    window.addEventListener("error", event => {
        if (event.target?.matches?.('script[type="module"],script[src*="/js/app."]')) fail();
    }, true);
    document.addEventListener("visibilitychange",arm);
    window.addEventListener("pagehide",()=>{clearTimeout(timer);if(done)remove();});
    window.addEventListener("pageshow",event=>{if(event.persisted)arm();});
})();
