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
    let staticOnly=false, slowFrames=0;
    let near=false, active=false, ctx, raf=0, start=0, last=0, previous=0;
    const unavailable = () => document.hidden || staticOnly || !near || !cast || !image.naturalWidth || lowPower || reduced.matches ||
        !document.body.classList.contains("stilledev-contact-open") ||
        document.body.matches(".stilledev-policy-open") ||
        document.documentElement.hasAttribute("data-prelaunch-veil") || document.querySelector("dialog[open]");
    // The tiny orbit and the harbour use compositor transforms. Pointer input
    // changes their viewpoint, never the geometry or the page's scroll.
    const horizon=document.querySelector(".studio-horizon");
    let cast=false;
    let tracking=0, px=0, py=0;
    function viewpoint() {
        tracking=0;
        if(!active) return;
        shell.style.setProperty("--tide-yaw",(px*10).toFixed(1)+"deg");
        shell.style.setProperty("--tide-pitch",(-py*8).toFixed(1)+"deg");
        horizon.style.setProperty("--tide-drift",(-px*13).toFixed(1)+"px");
        horizon.style.setProperty("--tide-lift",(-py*6).toFixed(1)+"px");
    }
    function track(event) {
        if(!active || event.pointerType==="touch") return;
        px=2*event.clientX/innerWidth-1;
        py=2*event.clientY/innerHeight-1;
        if(!tracking) tracking=requestAnimationFrame(viewpoint);
    }
    function replay(event) {
        if(!active || event.target.closest?.("a,button,input,dialog")) return;
        const box=core.getBoundingClientRect();
        const dx=(event.clientX-box.left)/box.width-.5;
        const dy=(event.clientY-box.top)/box.height-.5;
        if(dx*dx+dy*dy<.20) unfold();
    }
    function atmosphere(enabled) {
        if(!horizon) return;
        for(const node of [shell,horizon]) node.toggleAttribute("data-tide",enabled);
        if(!enabled) {
            cancelAnimationFrame(tracking);
            tracking=0;
        }
    }
    window.addEventListener("pointermove",track,{passive:true});
    window.addEventListener("pointerdown",replay,{passive:true,capture:true});
    function still() {
        cancelAnimationFrame(raf);
        raf=0;
        canvas.hidden=true;
        image.style.visibility="";
    }
    function useStill() {
        staticOnly=true;
        active=false;
        atmosphere(false);
        still();
        // Keep the 49 KB pre-render. Slower frames should not swap the artwork.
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
        if(slowFrames>=5) { useStill(); return; }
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
            const phase=Math.min(1,Math.max(0,(t-i*.023)/.862));
            const wave=Math.sin(Math.PI*phase)**2;
            ctx.translate(w*offsets[i]*wave,w*(i-3)*wave*.021);
            ctx.translate(0,(y+h*.5-.5)*w);
            ctx.scale(1+wave*.04,1-wave*.10);
            ctx.translate(0,-(y+h*.5-.5)*w);
            ctx.rotate(offsets[i]*wave*.67);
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
        if(!ctx) {useStill();return;}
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
        atmosphere(next);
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
    if(lowPower) useStill();
    // A cold browser can report dimensions before it has painted the WebP.
    // Reveal the metal and its orbit together, including on reduced motion.
    function showRelief() {
        if(cast) return;
        cast=true;
        core.setAttribute("data-cast","");
        sync();
    }
    function onLoad() {
        if(image.decode) image.decode().then(showRelief,showRelief);
        else showRelief();
    }
    image.addEventListener("load",onLoad);
    if(image.complete && image.naturalWidth) onLoad();
    image.addEventListener("error",()=>{ useStill(); image.src="/assets/meta/stille-signal.svg"; },{once:true});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    function motion() {
        if(active && performance.now()-previous>1800) unfold();
    }
    for(const type of ["scroll","wheel","touchmove"]) window.addEventListener(type,motion,{passive:true,capture:true});
})();
