// Home and Labs supply real queue progress. Reserve 100% for the first frame.
(() => {
    const el = document.getElementById("studio-dawn");
    if (!el) return;
    const labs = document.body.hasAttribute("data-stilledev-labs-document");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const project = labs && location.pathname.startsWith("/oliver-stille/project/");
    if (!labs) {
        const edition = new URLSearchParams(location.search).get("sky");
        if (edition === "eclipse" || edition === "glacier") document.documentElement.dataset.sky = edition;
    }
    let parked = project;
    let safety;
    el.hidden = parked;
    // Rings live on distinct tilted planes and pass in front of and behind
    // the seal. The loader never creates a second WebGL renderer.
    const label = labs ? "Stilledev Labs" : "Stilledev";
    let dust = "";
    for (let i=0; i<114; i++) {
        const a=i*2.39996, radius=127+(i%17)*10;
        const x=300+radius*Math.cos(a),y=300+radius*Math.sin(a);
        const size=.32+(i%8)*.098;
        dust+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+size.toFixed(2)+'" opacity="'+(.25+i%5*.12).toFixed(2)+'"/>';
    }
    el.innerHTML = `
      <div class="dawn-light" aria-hidden="true"></div>
      <div class="dawn-stage" aria-hidden="true">
        <svg class="dawn-stars" viewBox="0 0 600 600" fill="#d2fffa">${dust}</svg>
        <div class="dawn-depth">
          <div class="dawn-dial">
            <svg viewBox="0 0 240 240" fill="none">
              <defs>
                <linearGradient id="dawn-spectrum" x2="1" y2="1">
                  <stop stop-color="#f8ffff"/><stop offset=".33" stop-color="#58ffe2"/>
                  <stop offset=".65" stop-color="#57cfff"/><stop offset="1" stop-color="#d5cdff"/>
                </linearGradient>
              </defs>
              <circle cx="120" cy="120" r="118" pathLength="100" stroke="#bce3ff77" stroke-width="3" stroke-dasharray=".1 .9"/>
              <circle cx="120" cy="120" r="110" stroke="#a9eaff3d"/>
              <circle class="dawn-arc" cx="120" cy="120" r="110" stroke="url(#dawn-spectrum)" stroke-width="2.2" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 120 120)"/>
            </svg>
            <div class="dawn-spark"></div>
          </div>
          <div class="dawn-seal">
            <img alt="" loading="lazy" src="/assets/meta/objects/seal.webp" width="660" height="660">
          </div>
          <div class="dawn-plane"><div class="dawn-orbit"></div></div>
          <div class="dawn-plane twin"><div class="dawn-orbit"></div></div>
        </div>
      </div>
      <div class="dawn-caption" aria-hidden="true">
        <strong>${label}<i>.</i></strong>
        <div><span>Loading</span><em></em><b>0%</b></div>
      </div>`;
    const bar = el.querySelector("em");
    const digits = el.querySelector("b");
    const arc = el.querySelector(".dawn-arc");
    const spark = el.querySelector(".dawn-spark");
    let last = -1;
    let done = false;
    function paint(n) {
        if (parked || n <= last || done) return;
        last = n;
        bar.style.setProperty?.("--loaded", n + "%");
        digits.textContent = n + "%";
        if (n === 100) el.querySelector(".dawn-caption span").textContent = "Ready";
        el.setAttribute("aria-valuenow", n);
        arc.setAttribute("stroke-dashoffset", String(100 - n));
        spark.style.transform = "rotate(" + n * 3.6 + "deg)";
    }
    function set(value) {
        if (Number.isFinite(value)) paint(Math.min(99, Math.max(0, Math.round(value * 100))));
    }
    function begin() {
        if (done) return;
        parked = el.hidden = false;
        window.StilledevMotion?.loading();
        clearTimeout(safety);
        safety = setTimeout(fail, labs ? 25000 : 18000);
        set(0);
    }
    function park() {
        if (done) return;
        parked = el.hidden = true;
        clearTimeout(safety);
        document.body.classList.remove("is-loading");
    }
    function finish() {
        if (done || parked) return;
        paint(100);
        done = true;
        clearTimeout(safety);
        if (labs) document.body.classList.remove("is-loading");
        const settled = window.StilledevMotion?.ready();
        el.classList.add("dawn-ready");
        el.setAttribute("aria-hidden", "true");
        setTimeout(() => {
            el.remove();
            settled?.();
        }, reduced.matches ? 0 : 550);
    }
    function fail() {
        if (done || parked) return;
        if (labs && !location.pathname.startsWith("/oliver-stille/project/")) {
            done = true;
            clearTimeout(safety);
            location.replace("/oliver-stille/basic");
        } else finish();
    }
    window.StilledevLoader = { begin, park, set, finish, fail, get done() { return done; } };
    if (project) park();
    else begin();
    if (document.body.classList.contains("studio-basic-mode")) finish();
    window.addEventListener("pagehide", finish, { once: true });
})();
