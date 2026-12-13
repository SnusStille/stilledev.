/* © 2026 Stilledev. All rights reserved.
 *
 * One small surprise for the public page: type "stille" anywhere and the
 * studio answers with a constellation and a greeting.
 *
 * It is deliberately not announced. The contact column and the footer are
 * quiet enough that a visitor who pokes at the site deserves the one thing
 * that is not part of the interface. Anyone who does not find it loses
 * nothing; the page is identical.
 *
 * The canvas is created on the trigger and removed when the last particle
 * fades, so an idle page pays no animation cost. Reduced motion gets the
 * greeting without the burst.
 */

(function () {
    "use strict";

    if (window.__stilledevDelight) return;
    window.__stilledevDelight = { found: false };

    var buffer = "";
    var last = 0;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // A small hello for the people who open the console. It is the same
    // invitation, for the audience most likely to look.
    try {
        console.log(
            "%cStilledev.%c  Hej. Type stille.",
            "color:#7ee2c4;font:600 13px monospace;letter-spacing:.14em",
            "color:#8a979b;font:11px monospace",
        );
    } catch (error) { /* no console is fine */ }

    function ignored(target) {
        if (!target || !target.closest) return false;
        return Boolean(target.closest("input, textarea, select, [contenteditable], [role='textbox']"));
    }

    function greeting() {
        var line = document.createElement("p");
        line.className = "stilledev-hej";
        line.setAttribute("role", "status");
        line.textContent = "Hej. Du hittade studion.";
        line.style.cssText = [
            "position:fixed",
            "left:50%",
            "bottom:max(76px, calc(env(safe-area-inset-bottom) + 62px))",
            "transform:translateX(-50%)",
            "z-index:2147483001",
            "margin:0",
            "padding:.7em 1.1em",
            "border:1px solid rgb(126 226 196 / 38%)",
            "background:rgb(4 10 12 / 78%)",
            "backdrop-filter:blur(10px)",
            "-webkit-backdrop-filter:blur(10px)",
            "color:#c9f5ea",
            "font:400 10px/1.5 nbarchitekt, monospace",
            "letter-spacing:.2em",
            "text-transform:uppercase",
            "pointer-events:none",
            "opacity:0",
            "transition:opacity .5s ease, transform .5s ease",
        ].join(";");
        document.body.appendChild(line);
        window.requestAnimationFrame(function () {
            line.style.opacity = "1";
            line.style.transform = "translate(-50%, -6px)";
        });
        window.setTimeout(function () {
            line.style.opacity = "0";
            window.setTimeout(function () { line.remove(); }, 600);
        }, 2600);
    }

    function burst() {
        var canvas = document.createElement("canvas");
        canvas.className = "stilledev-constellation";
        canvas.style.cssText = [
            "position:fixed",
            "inset:0",
            "width:100%",
            "height:100%",
            "z-index:2147483000",
            "pointer-events:none",
        ].join(";");
        document.body.appendChild(canvas);

        var ratio = Math.min(window.devicePixelRatio || 1, 2);
        var width = window.innerWidth;
        var height = window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        var ctx = canvas.getContext("2d");
        if (!ctx) { canvas.remove(); return; }
        ctx.scale(ratio, ratio);

        var cx = width / 2;
        var cy = height * 0.42;
        var colors = ["#7ee2c4", "#b7efe8", "#f2cf7a", "#e8fbf6"];
        var parts = [];
        var count = window.innerWidth < 600 ? 54 : 86;
        for (var i = 0; i < count; i += 1) {
            var angle = (Math.PI * 2 * i) / count + Math.random() * 0.32;
            var speed = 0.45 + Math.random() * 1.5;
            parts.push({
                x: cx + (Math.random() - 0.5) * 24,
                y: cy + (Math.random() - 0.5) * 24,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 0.35,
                size: 0.7 + Math.random() * 1.8,
                life: 0.7 + Math.random() * 0.6,
                color: colors[i % colors.length],
            });
        }

        var started = performance.now();
        function draw(now) {
            var t = (now - started) / 1000;
            ctx.clearRect(0, 0, width, height);
            var alive = 0;
            for (var j = 0; j < parts.length; j += 1) {
                var p = parts[j];
                if (t > p.life) continue;
                alive += 1;
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.006;
                var alpha = Math.max(0, 1 - t / p.life);
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            if (alive > 0 && t < 2.4) {
                window.requestAnimationFrame(draw);
            } else {
                canvas.remove();
            }
        }
        window.requestAnimationFrame(draw);
        greeting();
    }

    function found() {
        var now = Date.now();
        if (now - last < 5000) return;
        last = now;
        window.__stilledevDelight.found = true;
        if (reduced) greeting();
        else burst();
    }

    document.addEventListener("keydown", function (event) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (ignored(event.target)) return;
        if (!event.key || event.key.length !== 1) return;
        buffer = (buffer + event.key.toLowerCase()).slice(-12);
        if (buffer.slice(-6) === "stille") found();
    }, true);
})();
