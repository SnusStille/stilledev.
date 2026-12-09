(() => {
    if (window.StilledevContactBackdrop) return;
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const cursor = document.createElement("div");
    cursor.className = "stilledev-cursor";
    cursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(cursor);

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = 0;

    const interactiveSelector = "a, button, input, textarea, select, [role='button'], [tabindex]:not([tabindex='-1'])";

    function render() {
        currentX += (targetX - currentX) * 0.22;
        currentY += (targetY - currentY) * 0.22;
        cursor.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
        if (Math.abs(targetX - currentX) > 0.1 || Math.abs(targetY - currentY) > 0.1) {
            rafId = requestAnimationFrame(render);
        } else {
            rafId = 0;
        }
    }

    document.addEventListener("pointermove", (e) => {
        targetX = e.clientX;
        targetY = e.clientY;
        if (!cursor.classList.contains("is-visible")) {
            currentX = targetX;
            currentY = targetY;
            cursor.classList.add("is-visible");
        }
        const isInteractive = Boolean(e.target?.closest?.(interactiveSelector));
        cursor.classList.toggle("is-hovering", isInteractive);
        if (!rafId) rafId = requestAnimationFrame(render);
    }, { passive: true });

    document.addEventListener("pointerdown", () => cursor.classList.add("is-pressed"), { passive: true });
    document.addEventListener("pointerup", () => cursor.classList.remove("is-pressed"), { passive: true });
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"), { passive: true });
})();
