const field = document.querySelector("#tide-field");
const strength = document.querySelector("#wave-strength");
const motion = document.querySelector("#wave-motion");
const ctx = field.getContext("2d");
let frame = 0;
let phase = 0;
let startedAt;

function draw() {
    const { width, height } = field;
    const amplitude = Number(strength.value) * .85;
    ctx.fillStyle = "#071820";
    ctx.fillRect(0, 0, width, height);

    const water = ctx.createLinearGradient(0, 0, width, height);
    water.addColorStop(0, "#287b99");
    water.addColorStop(.52, "#b8fbeb");
    water.addColorStop(1, "#e5bd63");
    ctx.strokeStyle = water;

    for (let row = 0; row < 38; row++) {
        const depth = row / 37;
        ctx.globalAlpha = .15 + .65 * depth;
        ctx.lineWidth = .7 + depth;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 8) {
            const u = x / width;
            const y = height * (.15 + depth * .7) + amplitude * (
                .62 * Math.sin(u * 11 + depth * 8 + phase) +
                .38 * Math.sin(u * 21 - depth * 7 - phase * 1.3)
            );
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

function animate(time) {
    startedAt ??= time - phase * 1800;
    phase = (time - startedAt) / 1800;
    draw();
    frame = requestAnimationFrame(animate);
}

if (ctx) {
    draw();
    strength.addEventListener("input", draw);
    motion.addEventListener("click", () => {
        if (frame) {
            cancelAnimationFrame(frame);
            frame = 0;
            startedAt = undefined;
        } else frame = requestAnimationFrame(animate);
        motion.ariaPressed = String(Boolean(frame));
        motion.textContent = frame ? "Pause motion" : "Play motion";
    });
} else {
    strength.disabled = true;
    motion.disabled = true;
}
