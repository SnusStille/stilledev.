// Home and Labs supply real queue progress. Reserve 100% for the first frame.
(() => {
    const el = document.getElementById("studio-dawn");
    if (!el) return;
    const labs = document.body.hasAttribute("data-stilledev-labs-document");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (labs && location.pathname.startsWith("/oliver-stille/project/")) el.hidden = true;
    el.innerHTML = `
      <div class="dawn-light" aria-hidden="true"></div>
      <div class="dawn-dial" aria-hidden="true">
        <svg viewBox="0 0 240 240" fill="none">
          <circle cx="120" cy="120" r="115" pathLength="100" stroke="#dcfaff73" stroke-width="4" stroke-dasharray=".1 .9"/>
          <circle cx="120" cy="120" r="107" stroke="#bfeaff45"/>
          <circle class="dawn-arc" cx="120" cy="120" r="107" stroke="#baffee" stroke-width="1.7" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 120 120)"/>
        </svg>
        <div class="dawn-spark"></div>
        <div class="dawn-metal"><img alt="" src="/assets/meta/stilledev.svg" width="128" height="128"></div>
      </div>
      <div class="dawn-caption" aria-hidden="true">
        <strong>Stilledev${labs ? ' Labs' : ''}<i>.</i></strong>
        <div><span>Loading</span><b>0%</b></div>
      </div>`;
    const digits = el.querySelector("b");
    const arc = el.querySelector(".dawn-arc");
    const spark = el.querySelector(".dawn-spark");
    let last = -1;
    let done = false;
    function paint(n) {
        if (n <= last || done) return;
        last = n;
        digits.textContent = n + "%";
        el.setAttribute("aria-valuenow", n);
        arc.setAttribute("stroke-dashoffset", String(100 - n));
        spark.style.transform = "rotate(" + n * 3.6 + "deg)";
    }
    function set(value) {
        if (Number.isFinite(value)) paint(Math.min(99, Math.max(0, Math.round(value * 100))));
    }
    function finish() {
        if (done) return;
        paint(100);
        done = true;
        clearTimeout(safety);
        el.classList.add("dawn-ready");
        el.setAttribute("aria-hidden", "true");
        setTimeout(() => el.remove(), reduced.matches ? 0 : 550);
    }
    const safety = setTimeout(finish, 18000);
    window.StilledevLoader = { set, finish };
    set(0);
    if (document.body.classList.contains("studio-basic-mode")) finish();
    window.addEventListener("pagehide", finish, { once: true });
})();
