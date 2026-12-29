// Home and Labs supply real queue progress. Reserve 100% for the first frame.
(() => {
    const el = document.getElementById("studio-dawn");
    if (!el) return;
    const labs = document.body.hasAttribute("data-stilledev-labs-document");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const project = labs && location.pathname.startsWith("/oliver-stille/project/");
    let parked = project;
    let safety;
    el.hidden = parked;
    // The projected orbit passes behind the lens, then crosses its near rim.
    // Reuse the same geometry for both halves, with no second WebGL context.
    let rings = "";
    for (let i = -5; i <= 5; i++) {
        rings += `<ellipse cx="240" cy="135" rx="${206 + i * 4}" ry="${55 + i * 2.8}"
            stroke-width="${i === 0 ? 1.1 : .55}" opacity="${i === 0 ? 1 : .5 - Math.abs(i) * .067}"/>`;
    }
    const label = labs ? "Stilledev Labs" : "Stilledev";
    el.innerHTML = `
      <div class="dawn-light" aria-hidden="true"></div>
      <div class="dawn-stage" aria-hidden="true">
        <svg class="dawn-flight" viewBox="0 0 480 270" fill="none">
          <defs>
            <linearGradient id="dawn-spectrum">
              <stop stop-color="#4ee5eb"/><stop offset=".21" stop-color="#edfffa"/>
              <stop offset=".49" stop-color="#5aebff"/><stop offset=".74" stop-color="#98b9ff"/>
              <stop offset="1" stop-color="#cdc8ff"/>
            </linearGradient>
            <g id="dawn-bands" stroke="url(#dawn-spectrum)">${rings}</g>
          </defs>
          <use href="#dawn-bands"/>
          <ellipse cx="240" cy="135" rx="183" ry="43" stroke="#d4ffff99" stroke-dasharray=".6 6" stroke-width="1.4"/>
          <circle cx="446" cy="135" r="2.1" fill="#fff"/>
        </svg>
        <div class="dawn-dial">
          <div class="dawn-lens">
            <div class="dawn-metal"><img alt="" src="/assets/meta/stilledev.svg" width="128" height="128"></div>
          </div>
          <svg viewBox="0 0 240 240" fill="none">
            <circle cx="120" cy="120" r="115" pathLength="100" stroke="#bce3ff87" stroke-width="4" stroke-dasharray=".095 .905"/>
            <circle cx="120" cy="120" r="115" pathLength="100" stroke="#d4ffff" stroke-width="8" stroke-dasharray=".15 9.85" transform="rotate(-90 120 120)"/>
            <circle cx="120" cy="120" r="107" stroke="#bfeaff45"/>
            <circle class="dawn-arc" cx="120" cy="120" r="107" stroke="url(#dawn-spectrum)" stroke-width="2.1" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 120 120)"/>
          </svg>
          <div class="dawn-spark"></div>
        </div>
        <svg class="dawn-flight dawn-near" viewBox="0 0 480 270" fill="none">
          <use href="#dawn-bands"/>
          <path d="M34 135a206 55 0 0 0 412 0" pathLength="100" stroke="white" stroke-linecap="round" stroke-width="2.7" stroke-dasharray=".25 100"/>
        </svg>
      </div>
      <div class="dawn-caption" aria-hidden="true">
        <strong>${label}<i>.</i></strong>
        <div><span>Loading</span><b>0%</b></div>
      </div>`;
    const digits = el.querySelector("b");
    const arc = el.querySelector(".dawn-arc");
    const spark = el.querySelector(".dawn-spark");
    let last = -1;
    let done = false;
    function paint(n) {
        if (parked || n <= last || done) return;
        last = n;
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
