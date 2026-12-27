import { sculpture } from "./sculpture.js";
export function orbit(canvas) {
  try {
    const run=sculpture(canvas);
    if(run)return run;
  } catch {
    const clean=canvas.cloneNode();
    canvas.replaceWith(clean);
    canvas=clean;
  }
  return wire(canvas);
}
// Orthographic sections of a twisted torus. Drawn with a fixed particle budget.
function wire(canvas) {
  const ctx = canvas.getContext("2d", { alpha: true }),
    reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (!ctx) return () => {};
  let w,
    h,
    scale,
    mode = "chat",
    frame = 0,
    last = 0,
    start = performance.now(),
    mx = 0,
    my = 0,
    px = 0,
    py = 0,
    live = true;
  const tau = Math.PI * 2;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    w = rect.width;
    h = rect.height;
    scale = Math.min(2, devicePixelRatio, Math.sqrt(420000 / (w*h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function render(t) {
    frame = 0;
    if (!live || document.hidden || !w || modal?.open) return;
    // Keep a single still frame behind the travelling surface.
    const still = reduce.matches || navigator.connection?.saveData || document.documentElement.hasAttribute("data-flight");
    if (!still) frame = requestAnimationFrame(render);
    if (t - last < 1000 / (w < 600 ? 22 : 30) && !still) return;
    last = t;
    const time = reduce.matches ? 1.5 : Math.max(0, (t - start) / 1000);
    px += (mx - px) * 0.045;
    py += (my - py) * 0.045;
    ctx.clearRect(0, 0, w, h);
    const r =
      Math.min(w * 0.28, h * 0.34) * (1+.025*(window.StilledevMusic?.pulse()||0)) *
      (reduce.matches ? 1 : 1 - 0.26 * Math.exp(-time * 3));
    const n = w > 650 ? 112 : 80,
      m = w > 650 ? 56 : 44;
    ctx.save();
    ctx.translate(w / 2, h * 0.49);
    ctx.rotate(-0.27 + px * 0.23);
    ctx.globalCompositeOperation = "lighter";
    const tilt = 0.55 + 0.18 * Math.cos(time * 0.63) + py * 0.35,
      ct = Math.cos(tilt),
      st = Math.sin(tilt);
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        phase = a * 3 + time * 0.72;
      const c = Math.cos(a),
        s = Math.sin(a),
        swell = 0.25 + 0.058 * Math.sin(phase),
        turn = phase * 0.5;
      const light = 0.5 + 0.5 * Math.cos(a * 2.5 + time * 0.9);
      const ca = Math.cos(turn),
        sa = Math.sin(turn);
      const path = new Path2D();
      ctx.fillStyle = "rgba(185,255,248," + (0.12 + 0.46 * light) + ")";
      let x, y, z;
      for (let j = 0; j <= m; j++) {
        const b = (tau * j) / m,
          f = swell * Math.cos(b),
          g = 0.44 * Math.sin(b),
          v = f * ca - g * sa,
          u = f * sa + g * ca;
        if (mode === "scan") {
          const lati = (i / n - 0.5) * Math.PI;
          x = Math.cos(b) * Math.cos(lati);
          z = Math.sin(b) * Math.cos(lati);
          y = Math.sin(lati) + 0.06 * Math.sin(b * 4 + time + lati * 4);
        } else if (mode === "automate") {
          x = 1.36 * c + v * c;
          y = 0.68 * Math.sin(a * 2) + v * s;
          z = 0.48 * s + u;
        } else if (mode === "build") {
          x = c * (0.74 + 0.12 * Math.sin(b * 3 + time) + v);
          y = s * (0.74 + 0.12 * Math.cos(b * 3 + time) + v);
          z = u + 0.18 * Math.sin(a * 4 + time);
        } else {
          x = (0.89 + v) * c;
          y = (0.89 + v) * s;
          z = 0.31 * Math.sin(a * 3 + time * 0.69) + u;
        }
        const fov = r / (1 + 0.17 * (y * st + z * ct)),
          X = x * fov,
          Y = (y * ct - z * st) * fov;
        if (!j) path.moveTo(X, Y);
        else path.lineTo(X, Y);
        if ((i * 3 + j) % 7 === 0) {
          ctx.fillRect(X, Y, 1.1, 1.1);
        }
      }
      const blue = mode === "automate" ? 190 : 238;
      ctx.strokeStyle =
        "rgba(" +
        Math.round(75 + 85 * light) +
        "," +
        blue +
        ",244," +
        (0.13 + 0.4 * light) +
        ")";
      ctx.lineWidth = i % 8 ? 0.56 : 1.04;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  function play() {
    cancelAnimationFrame(frame);
    last = -100;
    frame = requestAnimationFrame(render);
  }
  addEventListener(
    "pointermove",
    (e) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    },
    { passive: true },
  );
  new ResizeObserver(() => {
    resize();
    play();
  }).observe(canvas);
  document.addEventListener("visibilitychange", play);
  const modal = document.getElementById("modal");
  const observer = new MutationObserver(play);
  if (modal) observer.observe(modal, {attributes:true, attributeFilter:["open"]});
  observer.observe(document.documentElement, {attributes:true, attributeFilter:["data-flight"]});
  reduce.addEventListener("change", play);
  return (state, running) => {
    mode = state;
    live = running;
    start = performance.now();
    resize();
    play();
  };
}
