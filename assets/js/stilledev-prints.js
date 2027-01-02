// Light studies. Draw a small proof on demand. Only the download uses a
// full-size canvas, and the same seed keeps the proof and print in register.
const studies = [
    ["Fjord", "#56fad8", "#488cff", "#04101a"],
    ["Eclipse", "#ffa55d", "#bc70ed", "#100918"],
    ["Glacier", "#dae9fe", "#7099bc", "#0a1016"]
];
const relief = new Image();
relief.src = "/assets/meta/stilledev-relief.png";
function draw(canvas, index, portrait, proof, planet) {
    const [, ice, ink, night] = studies[index];
    const factor = proof ? .25 : 1;
    const w = canvas.width = (portrait ? 1440 : 2560) * factor;
    const h = canvas.height = (portrait ? 3120 : 1440) * factor;
    const c = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    c.fillStyle = night;
    c.fillRect(0,0,w,h);
    c.scale(factor,factor);
    c.translate(w/(factor*2), h/(factor*2));
    let seed = 57699 + 300*index;
    const noise = () => (seed = seed * 16807 % 2147483647)/2147483647;
    function glow(x,y,r,color) {
        const g = c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,color);
        g.addColorStop(1,color.slice(0,7)+"00");
        c.fillStyle = g;
        c.fillRect(x-r,y-r,2*r,2*r);
    }
    c.globalCompositeOperation = "lighter";
    glow(-520,270,1150,ice+"30");
    glow(660,-380,1260,ink+"47");
    for (let i=0;i<3200;i++) {
        const x = (noise()-.5)*w/factor, y = (noise()-.5)*h/factor;
        const s = .65+noise()**8*2.7;
        c.globalAlpha = .12+noise()*.78;
        c.fillStyle = "#e7ffff";
        c.fillRect(x,y,s,s);
        if (s>2.9) glow(x,y,s*5,ice+"66");
    }
    c.globalAlpha = 1;
    c.save();
    c.rotate((portrait ? -1.02 : -.32) + index*.13);
    const threads = c.createLinearGradient(-1150,0,1150,0);
    threads.addColorStop(0,ice); threads.addColorStop(.4,ice);
    threads.addColorStop(.6,ink); threads.addColorStop(1,ink);
    c.strokeStyle = threads;
    const twist = (x,q) => 265*Math.sin(x*.003 + q*2.2 + index*1.37) +
        110*Math.sin(x*.005 - q*2.8 + index) + 60*Math.cos(x*.0014+q) + q*124;
    for (let i=0;i<=200;i++) {
        const q = i/100-1;
        c.beginPath();
        for (let x=-1850;x<=1850;x+=10) c.lineTo(x,twist(x,q));
        c.globalAlpha = .05+.11*(1-Math.abs(q))+.17*(i%9===0);
        c.lineWidth = i%9===0 ? 1.6 : .88;
        c.stroke();
        if (i%10===0) { c.lineWidth = 34; c.globalAlpha = .017; c.stroke(); }
    }
    c.restore();
    // Use the exact same planet as the live sky, rendered once offline.
    c.save();
    c.globalCompositeOperation="source-over";
    c.translate(portrait ? -345 : -765, portrait ? -756 : -286);
    const size = (portrait ? 650 : 760) * (index ? 1 : 1.18);
    c.drawImage(planet,-size/2,-size/2,size,size);
    c.restore();
    // Two arcs of the same inclined orbit, passing behind and in front of the relief.
    function arc(start) {
        c.save();
        c.rotate(-.43 + index*.39);
        c.strokeStyle = "#dafff8";
        for(let i=0;i<9;i++){
            c.globalAlpha = i===0 ? .8 : .09;
            c.lineWidth = i===0 ? 1.9 : 1;
            c.beginPath();
            c.ellipse(0,0,585+i*6,154+i*3,0,start,start+Math.PI);
            c.stroke();
        }
        c.restore();
    }
    glow(0,0,480,ice+"52");
    arc(Math.PI);
    c.globalCompositeOperation = "source-over";
    c.drawImage(relief,-257,-257,514,514);
    c.globalCompositeOperation = "lighter";
    arc(0);
    glow(-163,-185,60,"#dbffffb0");
}

export function openPrints() {
    if (document.querySelector("#light-studies")) return;
    const dialog = document.createElement("dialog");
    dialog.id = "light-studies";
    dialog.setAttribute("aria-labelledby","studies-title");
    dialog.innerHTML = `
        <button type="button" class="print-close" aria-label="Close wallpapers"><svg viewBox="0 0 24 24" stroke="currentColor"><path d="M5 5l14 14m0-14L5 19"/></svg></button>
        <div class="print-proof"><canvas role="img"></canvas></div>
        <div class="print-controls">
            <small>Stilledev　/　Wallpapers</small>
            <h2 id="studies-title">Light studies.</h2>
            <div class="print-swatches" role="group" aria-label="Colour">
                ${studies.map(([label, color]) => `<button style="--swatch:${color}">${label}</button>`).join("")}
            </div>
            <div class="print-format" role="group" aria-label="Orientation"><button>Phone</button><button>Desktop</button></div>
            <button type="button" class="print-save" disabled>Download PNG <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.5"><path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/></svg></button>
            <div class="print-links">
                <button type="button" class="print-share">Copy link</button>
                <button type="button" data-sky-card aria-haspopup="dialog">Sky card <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3" transform="rotate(-12 12 12)"/><path d="m6 11 7-1.5m-6 5 4-1M17 11v4m-2-2h4"/></svg></button>
            </div>
            <small role="status"></small>
        </div>`;
    document.body.append(dialog);
    const canvas = dialog.querySelector("canvas");
    const save = dialog.querySelector(".print-save");
    const status = dialog.querySelector("[role=status]");
    const colors = [...dialog.querySelectorAll(".print-swatches button")];
    const sizes = [...dialog.querySelectorAll(".print-format button")];
    let portrait = innerHeight>innerWidth, index = window.StilledevSky?.index ?? 0, version = 0, planet;
    async function refresh() {
        const revision = ++version;
        save.disabled = true;
        colors.forEach((b,i) => b.setAttribute("aria-pressed", i===index));
        sizes.forEach((b,i) => b.setAttribute("aria-pressed", portrait===(i===0)));
        status.textContent = "Loading artwork…";
        const image = new Image();
        image.src = "/assets/meta/skies/"+studies[index][0].toLowerCase()+".webp";
        try { await Promise.all([image.decode(),relief.decode()]); }
        catch {
            if (version === revision) status.textContent = "Image unavailable. Select your sky to retry.";
            return;
        }
        if (!dialog.open || version !== revision) return;
        planet = image;
        canvas.setAttribute("aria-label", studies[index][0]+" · "+ (portrait ? "Phone" : "Desktop"));
        status.textContent = portrait ? "1440 × 3120" : "2560 × 1440";
        draw(canvas, index, portrait, true, planet);
        save.disabled = false;
    }
    for (const type of ["pointerdown","pointerup","mousemove","mousedown","mouseup","click","keydown","keyup","wheel","touchmove"]) {
        dialog.addEventListener(type, e => e.stopPropagation());
    }
    colors.forEach((b,i) => b.onclick = () => { index=i; window.StilledevSky?.select(index); refresh(); });
    sizes.forEach((b,i) => b.onclick = () => { portrait=i===0; refresh(); });
    dialog.querySelector(".print-close").onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    dialog.querySelector(".print-share").onclick = async () => {
        const name = studies[index][0];
        const link = "https://www.stilledev.se/?sky="+name.toLowerCase();
        try {
            await navigator.clipboard.writeText(link);
            status.textContent = name+" scene link copied.";
        } catch { status.textContent = link; }
    };
    save.onclick = () => {
        save.disabled = true;
        const full = document.createElement("canvas");
        const revision = version;
        draw(full,index,portrait,false,planet);
        const title = "Stilledev-" + studies[index][0] + (portrait ? "-phone" : "-desktop");
        full.toBlob(blob => {
            if (revision === version) save.disabled = false;
            full.width = 0;
            if (!blob) { status.textContent = "Could not export. Try again."; return; }
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = title+".png";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href),60000);
        });
    };
    dialog.showModal();
    dialog.querySelector(".print-close").focus();
    refresh();
}
