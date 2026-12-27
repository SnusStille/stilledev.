// One transient projection surface for Hydra, Vue and regular documents.
// The router and the release gate own every URL, focus and access decision.
(() => {
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width: 720px), (pointer: coarse)");
    const tau = 2 * Math.PI;
    const { sin, cos, min, max } = Math;
    const ease = x => x * x * (3 - 2 * x);
    const mix = (a,b,t) => a + (b-a)*t;
    const tint = {
        home:"#a8edff", contact:"#8affdf", labs:"#a6bcff", legal:"#bfdce8",
        intelligence:"#83ffe8", creation:"#93ddff", gallery:"#ffd4a5"
    };

    function destination(input) {
        const url = new URL(input, location.href);
        const path = url.pathname.replace(/\/$/,"") || "/";
        const mode = url.searchParams.get("mode");
        if (/^\/(legal|privacy)(\/|$)/.test(path)) return "legal";
        if (path === "/contact-info" || url.hash === "#contact" || url.searchParams.get("contact") === "1") return "contact";
        if (url.hash==="#budai" || path.endsWith("/budai") || (path.startsWith("/ecosystem") && (!mode || mode === "chat"))) return "intelligence";
        if (url.hash==="#custom-websites" || /\/(custom-websites|quick-fixes|launch-check|brief)(\.html)?\/?$/.test(path) || mode === "build" || mode === "custom" || mode === "quick") return "creation";
        if (path.startsWith("/work") || path.includes("/project/")) return "gallery";
        if (path.startsWith("/oliver-stille") || path.startsWith("/ecosystem")) return "labs";
        return "home";
    }
    // A common parametric grid supplies the same number of vertices for every
    // destination. Adjacent strands stay connected throughout the interpolation.
    function point(kind,u,v) {
        const a = u*tau, b = v*2-1;
        switch (kind) {
            case "intelligence": {
                const r = .69 + .26*cos(3*a) + .09*cos(tau*v);
                return [r*cos(2*a),r*sin(2*a),.38*sin(3*a)+.4*b];
            }
            case "contact": {
                const r = 1-.44*b*b;
                return [r*cos(a),b*.8+.1*sin(2*a+b*2),r*sin(a)];
            }
            case "labs": {
                const h = (u-.5)*3;
                return [h,b,.48*sin(4*h+b)*cos(b*3)+.2*b];
            }
            case "legal": case "creation": case "gallery": {
                const edge = u*4, i = min(3,Math.floor(edge)), q = (edge-i)*2-1;
                const x = [q,1,-q,-1][i], y = [-1,q,1,-q][i];
                if (kind === "legal") return [.86*x+.35*b,.68*y,.8*b];
                if (kind === "creation") return [x*(.58+v*.45),.8*b,y*.62];
                return [.54*x+1.6*b,.76*y,.55*cos(b*3)];
            }
            default: return [.95*sin(a)+.16*b,1.8*u-.9,.53*cos(a)+b*.42];
        }
    }
    let previous = location.href, raf = 0, expiry = 0, canvas, ctx, ghost, lastCard, lastOrigin;
    let lastIndex = window.navigation?.currentEntry?.index;
    let interrupted = false;
    const blocked = () => document.hidden || reduced.matches || navigator.connection?.saveData ||
        root.hasAttribute("data-prelaunch-veil") || root.hasAttribute("data-prelaunch-hold");
    function clear() {
        clearTimeout(expiry);
        cancelAnimationFrame(raf);
        raf = 0;
        ghost?.remove();
        ghost = null;
        canvas?.getAnimations().forEach(animation => animation.cancel());
        canvas?.remove();
        root.removeAttribute("data-flight");
    }
    function expand(card, back) {
        if (!document.body || back) return;
        ghost = document.createElement("img");
        ghost.src = card.src;
        ghost.alt = "";
        ghost.className = "stille-exhibit";
        const box = card.box;
        const w = min(innerWidth*.87,innerHeight*1.41);
        const h = w*box.height/box.width;
        const dx = box.x+box.width/2-innerWidth/2;
        const dy = box.y+box.height/2-innerHeight/2;
        ghost.style.width = w+"px";
        ghost.style.height = h+"px";
        document.body.append(ghost);
        ghost.animate([
            {transform:"translate(-50%, -50%) translate("+dx+"px,"+dy+"px) scale("+box.width/w+")",opacity:1,borderRadius:"26px"},
            {opacity:.94,offset:.46},
            {transform:"translate(-50%, -50%) perspective(900px) rotateX(7deg) scale(1.13)",opacity:0,borderRadius:0}
        ], {duration:520, easing:"cubic-bezier(.27,.04,.16,1)", fill:"both"});
    }
    function travel(from, to, back = false, small = false, stage = "local") {
        const overlap = !!raf;
        clear();
        if (blocked() || !Element.prototype.animate || !tint[to] || !tint[from]) return;
        const short = small || (from === "legal" && to === "legal");
        const lite = compact.matches || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2 || interrupted;
        const leaving = stage === "exit";
        const entering = stage === "entry";
        const duration = leaving ? 1050 : short ? 255 : entering ? (lite ? 440 : 590) : lite ? 460 : 610;
        const origin = lastOrigin && performance.now()-lastOrigin.time<350 ? lastOrigin : null;
        if (lastCard && !short && origin?.card && !back && !leaving) expand(lastCard,back);
        lastCard = null;
        lastOrigin = null;
        canvas ||= document.createElement("canvas");
        ctx ||= canvas.getContext("2d",{alpha:true});
        if (!ctx) { clear(); return; }
        canvas.className = "stille-flight";
        canvas.setAttribute("aria-hidden","true");
        root.dataset.flight = to;
        // This script runs in the head. Draw before the incoming document
        // has any visible content, even on a cold load with slow modules.
        (document.body || root).append(canvas);
        expiry = setTimeout(clear, duration + 900);
        const scale = min(devicePixelRatio,1.5,Math.sqrt((lite?260000:630000)/(innerWidth*innerHeight)));
        const w = canvas.width = Math.round(innerWidth*scale);
        const h = canvas.height = Math.round(innerHeight*scale);
        const size = min(w,h)*.42;
        const rows = lite ? 10 : 18, cols = lite ? 24 : 44;
        const nodes = [];
        for (let i=0; i<=rows; i++) for (let j=0; j<=cols; j++) {
            const u=j/cols, v=i/rows;
            nodes.push({a:point(from,u,v),b:point(to,u,v),x:0,y:0,d:0,u,v});
        }
        const ink = tint[to];
        // Rasterise the large radial falloff once, then composite it with
        // the line work instead of evaluating a gradient every frame.
        const wash = document.createElement("canvas");
        wash.width = 192;
        wash.height = Math.max(1, Math.round(192*h/w));
        const brush = wash.getContext("2d");
        if (!brush) { clear(); return; }
        const radius = Math.min(wash.width,wash.height)*.67;
        const bright = brush.createRadialGradient(96,wash.height/2,0,96,wash.height/2,radius);
        bright.addColorStop(0,ink+"42");
        bright.addColorStop(1,ink+"00");
        brush.fillStyle = "#030e16";
        brush.fillRect(0,0,wash.width,wash.height);
        brush.fillStyle = bright;
        brush.fillRect(0,0,wash.width,wash.height);
        const focal = to==="contact" ? (compact.matches ? [.5,.32] : [.7,.49]) :
            to==="intelligence" ? [.5,.26] : [.5,.5];
        // On arrival opacity only decreases. The compositor keeps dissolving
        // the surface while a heavy WebGL scene compiles on the main thread.
        const level = short ? .19 : overlap ? .58 : entering ? 1 : .76;
        const fade = canvas.animate(leaving ? [
            {opacity:0}, {opacity:.96,offset:.21}, {opacity:.94,offset:.7}, {opacity:0}
        ] : [{opacity:level}, {opacity:level*.78,offset:.24}, {opacity:0}],
            {duration,fill:"forwards",easing:"linear"});
        // Use the animation clock for BOTH geometry and opacity. Startup
        // compilation may hold the first composition for several frames.
        fade.onfinish = () => { if (fade.playState === "finished") clear(); };
        let last, late=0;
        function draw(now) {
            const t = min(1,max(0,(fade.currentTime || 0)/duration));
            if (blocked()) { clear(); return; }
            if (t>=1) return;
            if (last && now-last>48 && ++late>=2) interrupted = true;
            if (late >= 3 && !leaving) return; // Finish the compositor fade without more raster work.
            last = now;
            const phase = leaving ? .4*min(1,t*3) : entering ? .4+.6*t : t;
            const p = ease(phase), light = .55+.45*sin(Math.PI*phase);
            const f = back ? 1-p : p;
            const cx = w*mix(origin?.x??.5,focal[0],p);
            const cy = h*mix(origin?.y??.5,focal[1],p);
            const turn = (.5-f)*(short ? .24 : 1.55);
            const roll = mix(from==="contact"?-.54:.17,to==="contact"?-.54:to==="legal" ? .06 : -.31,p);
            const cr = cos(roll), sr = sin(roll), ca = cos(turn), sa = sin(turn);
            if (short) ctx.clearRect(0,0,w,h);
            ctx.globalAlpha = short ? .42 : 1;
            ctx.drawImage(wash,0,0,w,h);
            ctx.globalAlpha = light*(short ? .32 : 1);
            const lens = short ? 3.6 : 5.2-4.25*f;
            for (const n of nodes) {
                const k = to==="creation" ? ease(min(1,max(0,t*1.6-n.v*.6))) : p;
                const x = mix(n.a[0],n.b[0],k), y = mix(n.a[1],n.b[1],k);
                const z = mix(n.a[2],n.b[2],k)+.07*sin(n.u*19+t*6)*light;
                const rx = x*ca-z*sa;
                n.d = 2.8 / max(.56,lens-z*ca-x*sa);
                n.x = cx + size*(rx*cr-y*sr)*n.d;
                n.y = cy + size*(rx*sr+y*cr)*n.d;
            }
            ctx.strokeStyle = ink;
            ctx.lineWidth = max(.6,scale*.86);
            const step = interrupted ? 2 : 1;
            for (let i=0; i<=rows; i+=step) {
                ctx.globalAlpha = light*(short ? .12 : .16+.36*(.5+.5*cos(i*.66-p*10)));
                ctx.beginPath();
                for(let j=0;j<=cols;j++) {
                    const index = i*(cols+1)+j, n = nodes[index];
                    if (j) ctx.lineTo(n.x,n.y);
                    else ctx.moveTo(n.x,n.y);
                    if (i && j%4===0 && (to==="labs" || to==="intelligence" || to==="creation")) {
                        const other = nodes[index-cols-1];
                        ctx.lineTo(other.x,other.y);
                        ctx.moveTo(n.x,n.y);
                    }
                }
                ctx.stroke();
            }
            ctx.globalAlpha = light*(short ? .28 : .94);
            for (let i=0;i<nodes.length;i+=step) {
                const n=nodes[i];
                const flash = (n.u+n.v*.19-f*1.5+2)%1 < .06;
                if (!flash && i%3) continue;
                ctx.fillStyle = flash ? "#efffff" : ink;
                const r = min(4,n.d*(flash?2.45:1.15))*scale;
                ctx.fillRect(n.x,n.y,r,r);
            }
            raf = requestAnimationFrame(draw);
        }
        draw(performance.now());
    }
    function route(href, back, stage = "local") {
        const before = new URL(previous), next = new URL(href);
        previous = href;
        if (next.origin !== location.origin || before.origin !== next.origin) return;
        const from = destination(before), to = destination(next);
        if (before.pathname === next.pathname && from===to) return;
        travel(from,to,back, next.pathname===before.pathname && next.pathname.startsWith("/ecosystem"), stage);
    }
    function sync() {
        const index = window.navigation?.currentEntry?.index;
        route(location.href,index<lastIndex);
        lastIndex = index;
    }
    // Observe successful navigations only. No monkey-patching history or
    // cancelling links, including modified clicks, downloads and gate targets.
    window.navigation?.addEventListener("currententrychange",sync);
    for (const name of ["popstate","hashchange","route-change","stilledev-project-change","stilledev-legal-content"])
        window.addEventListener(name,sync);
    window.addEventListener("stilledev-scene-ready",() => {
        let open = !!window.StilledevContact?.isOpen();
        let project = window.AppState?.get?.("Work/project");
        const recent = () => lastOrigin && performance.now()-lastOrigin.time<250;
        window.AppState?.bind("ViewController/contact",value => {
            if (!!value===open) return;
            open = !!value;
            if (recent() && !raf) travel(open?"home":"contact",open?"contact":"home",!open);
        });
        window.AppState?.bind("Work/project",data => {
            if (!!data===!!project) return;
            project = data;
            if (recent() && !raf) travel(data?"gallery":destination(previous),data?destination("/work/"+data.perma):"gallery",!data);
        });
    });
    document.addEventListener("click",event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest?.("a,button");
        if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
        const img = link.querySelector(".preview-card-image");
        const box = (img||link).getBoundingClientRect();
        lastOrigin = {x:(box.x+box.width/2)/innerWidth,y:(box.y+box.height/2)/innerHeight,time:performance.now(),card:!!img};
        if (img?.naturalWidth && box.width) lastCard={box,src:img.currentSrc,path:location.pathname};
    },true);
    // Never hold a link, rewrite a URL or run a second animation at load.
    // The browser decides if this is a document change or a router update.
    function depart(url, back) {
        const to = new URL(url, location.href);
        if (to.origin !== location.origin || to.pathname === location.pathname ||
            !/^\/(?:$|legal(?:\/|$)|work(?:\/|$)|oliver-stille(?:\/|$)|oliver-profile\/studio\/|ecosystem(?:\/|$))/.test(to.pathname)) return;
        travel(destination(location.href),destination(to),back,false,"exit");
    }
    const nav = window.navigation;
    if (nav) nav.addEventListener("navigate", event => {
        if (event.destination.sameDocument || event.downloadRequest != null || event.formData ||
            event.navigationType==="reload" || event.defaultPrevented) return;
        depart(event.destination.url,event.destination.index>=0 && event.destination.index<lastIndex);
        event.signal.addEventListener("abort",clear,{once:true});
    });
    else window.addEventListener("click",event => {
        const a = event.target.closest?.("a[href]");
        if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey || a.hasAttribute("download") || (a.target && a.target!=="_self")) return;
        depart(a.href,false);
    });
    window.addEventListener("pagehide",clear);
    window.addEventListener("pageshow",event => {
        if (event.persisted) { clear(); previous = location.href; lastIndex = nav?.currentEntry?.index; }
    });
    document.addEventListener("visibilitychange",()=>{ if (document.hidden) clear(); });
    reduced.addEventListener("change",clear);
    const activation = nav?.activation;
    const type = performance.getEntriesByType("navigation")[0]?.type;
    if (type !== "reload" && activation?.navigationType !== "reload" && document.readyState === "loading") {
        const index = activation?.entry?.index;
        const prior = activation?.from || nav?.entries().find(item=>item.index===index-1);
        const source = prior?.url || document.referrer;
        if (source) {
            previous = source;
            route(location.href, prior?.index>index, "entry");
        } else if (prior) {
            travel("home",destination(location.href),prior.index>index,false,"entry");
        }
    }
})();
