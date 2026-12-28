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
        digits.textContent = n+"%";
        el.setAttribute("aria-valuenow",n);
        arc.setAttribute("stroke-dashoffset",String(100-n));
    }
    function finish() {
        if (done) return;
        set(1);
        done=true;
        clearTimeout(safety);
        el.classList.add("dawn-ready");
        el.setAttribute("aria-hidden","true");
        setTimeout(()=>el.remove(),reduced.matches?0:490);
    }
    const safety = setTimeout(finish,18000);
    window.StilledevLoader={set,finish};
    set(0);
    if (labs) {
        if (location.pathname.startsWith("/oliver-stille/project/")) el.hidden=true;
    } else if (document.body.classList.contains("studio-basic-mode")) finish();
    window.addEventListener("pagehide",finish,{once:true});
})();
