// The Stille Core. One pre-lit orthographic relief, seven rigid segments.
// The still is also the no-JS, reduced motion and low-power representation.
(() => {
    const core = document.querySelector(".stille-core");
    if (!core) return;
    const shell = core.parentElement;
    const image = core.querySelector("img");
    const canvas = core.querySelector("canvas");
    const directory = document.getElementById("stilledev-contact-directory");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const lowPower = navigator.connection?.saveData || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
    const cuts = [0,59,88,114,142,168,198,256];
    const offsets = [-.07,.115,-.13,.07,-.105,.12,-.06];
    let signal=false, slowFrames=0;
    let near=false, active=false, ctx, raf=0, start=0, last=0, previous=0;
    const unavailable = () => document.hidden || signal || !near || !image.naturalWidth || lowPower || reduced.matches ||
        !document.body.classList.contains("stilledev-contact-open") ||
        document.body.matches(".stilledev-policy-open,.studio-basic-mode") ||
        document.documentElement.hasAttribute("data-prelaunch-veil") || document.querySelector("dialog[open]");
    function still() {
        cancelAnimationFrame(raf);
        raf=0;
        canvas.hidden=true;
        image.style.visibility="";
    }
    function useSignal() {
        signal=true;
        active=false;
        still();
        image.src="/assets/meta/stille-signal.svg";
    }
    function render(now) {
        raf=0;
        if(!active) return;
        const t=Math.max(0,(now-start)/1350);
        if(t>=1) { still();return; }
        raf=requestAnimationFrame(render);
        if(now-last<31) return;
        // Sustained frames below 18 fps are a better signal than a single long load.
        if(last && now-last>56) slowFrames++; else slowFrames=0;
        if(slowFrames>=5) { useSignal(); return; }
        last=now;
        const spread=Math.sin(Math.PI*t)**2;
        const w=canvas.width, n=image.naturalWidth;
        ctx.clearRect(0,0,w,w);
        ctx.save();
        ctx.translate(w*.5,w*(.5-.02*spread));
        ctx.scale(1-.12*spread,1-.10*spread);
        for(let i=0;i<offsets.length;i++) {
            const y=cuts[i]/256, h=(cuts[i+1]-cuts[i])/256;
            ctx.save();
            ctx.translate(w*offsets[i]*spread, w*(i-3)*spread*.017);
            ctx.rotate(offsets[i]*spread*.67);
            ctx.drawImage(image,0,n*y,n,n*h,-w/2,(y-.5)*w,w,h*w);
            ctx.restore();
        }
        ctx.restore();
        image.style.visibility="hidden";
        canvas.hidden=false;
    }
    function unfold() {
        if(!active || raf) return;
        ctx ||= canvas.getContext("2d",{alpha:true});
        if(!ctx) {useSignal();return;}
        const width=Math.min(768,Math.round(core.clientWidth*Math.min(devicePixelRatio,1.5)));
        if(!width) return;
        if(canvas.width!==width) canvas.width=canvas.height=width;
        last=slowFrames=0;
        previous=start=performance.now();
        raf=requestAnimationFrame(render);
    }
    function sync() {
        const next=!unavailable();
        if(next===active) return;
        active=next;
        if(active) unfold(); else still();
    }
    const observer=new MutationObserver(sync);
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-prelaunch-veil"]});
    observer.observe(document.body,{attributes:true,subtree:true,attributeFilter:["open"]});
    if (directory && window.ResizeObserver) new ResizeObserver(()=>{
        if(!directory.hidden) shell.style.setProperty("--directory",directory.offsetHeight+"px");
    }).observe(directory);
    if(window.IntersectionObserver) new IntersectionObserver(([entry])=>{
        near=entry.isIntersecting;sync();
    }).observe(core);
    if(lowPower) useSignal();
    image.addEventListener("load",sync);
    image.addEventListener("error",()=>{ if(!image.src.endsWith("stilledev.svg")) image.src="/assets/meta/stilledev.svg"; },{once:true});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    function motion() {
        if(active && performance.now()-previous>1800) unfold();
    }
    for(const type of ["scroll","wheel","touchmove"]) window.addEventListener(type,motion,{passive:true,capture:true});
})();
