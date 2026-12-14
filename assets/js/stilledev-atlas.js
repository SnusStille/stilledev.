// Orthographic projection. The local point set is sampled from Natural Earth
// public-domain land at 1:110m (world-atlas v2). No maps or geolocation API.
(() => {
    const canvas = document.querySelector("#studio-earth");
    const shell = canvas?.parentElement;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!ctx || !shell) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const rad = Math.PI / 180, tau = Math.PI * 2;
    const home = [11.97, 57.7];
    const points = [], routes = [];
    let started = false, running = false, frame = 0, last = 0, hold = null;
    let yaw = 2, pitch = 40, toYaw = yaw, toPitch = pitch;
    let sy, cy, sx, cx, pixels = 0;
    function unit(lon,lat) {
        const c = Math.cos(lat*rad);
        return [c*Math.sin(lon*rad), Math.sin(lat*rad), c*Math.cos(lon*rad)];
    }
    const base = unit(...home);
    for(const city of [[-74,40.71],[-21.9,64.14],[55.27,25.2],[139.7,35.6],[-46.6,-23.55]]) {
        const right=unit(...city), path=[];
        for(let i=0;i<=72;i++) {
            const t=i/72, p=base.map((v,k)=>v*(1-t)+right[k]*t);
            const scale=(1+.17*Math.sin(Math.PI*t))/Math.hypot(...p);
            path.push(p.map(v=>v*scale));
        }
        routes.push(path);
    }
    function project([x,y,z]) {
        const d = z*cy+x*sy;
        return [x*cy-z*sy, d*sx-y*cx, d*cx+y*sx];
    }
    const grid=[];
    for (let lat=-75;lat<=75;lat+=15) grid.push(Array.from({length:121},(_,i)=>unit(i*3,lat)));
    for (let lon=0;lon<360;lon+=15) grid.push(Array.from({length:61},(_,i)=>unit(lon,i*3-90)));
    function line(path) {
        let start = true;
        for(const v of path) {
            const [x,y,z]=project(v);
            if(z<0 && x*x+y*y<1) {start=true;continue;}
            if(start) ctx.moveTo(x,y);
            else ctx.lineTo(x,y);
            start=false;
        }
    }
    function disk(x,y,r,colour) {
        ctx.fillStyle=colour;
        ctx.beginPath();
        ctx.arc(x,y,r,0,tau);
        ctx.fill();
    }
    function gradient(x,y,r,...stops) {
        const g=ctx.createRadialGradient(x,y,0,x,y,r);
        for(const [at,color] of stops) g.addColorStop(at,color);
        return g;
    }
    function beacon(x,y,k) {
        disk(x,y,k,gradient(x,y,k,[0,"#fffcdd"],[.22,"#ffcf84b3"],[1,"#ffb06300"]));
        disk(x,y,k*.17,"#fffde7");
    }
    function draw(ms) {
        if(!pixels) return;
        const t=reduced.matches?0:ms*.001;
        const delta=Math.min(64,ms-last);
        last=ms;
        const damping=hold||reduced.matches?1:1-Math.exp(-delta*.009);
        yaw+=(toYaw-yaw)*damping;
        pitch+=(toPitch-pitch)*damping;
        const turn=yaw+(hold?0:4*Math.sin(t*.21));
        sy=Math.sin(turn*rad);cy=Math.cos(turn*rad);
        sx=Math.sin(pitch*rad);cx=Math.cos(pitch*rad);
        const scale=pixels*.397;
        ctx.setTransform(scale,0,0,scale,pixels/2,pixels/2);
        ctx.clearRect(-1.3,-1.3,2.6,2.6);
        disk(0,0,1.23,gradient(0,0,1.23,[0,"#12253300"],[.735,"#76cded0a"],[.81,"#8af9e82b"],[1,"#76c9e400"]));
        disk(0,0,1,gradient(-.55,-.75,1.85,[0,"#235760"],[.55,"#0a1c2b"],[.92,"#070b17"],[1,"#232e3e"]));
        ctx.lineWidth=.0023;
        ctx.strokeStyle="#c6f4fb32";
        ctx.beginPath();
        for(const path of grid) line(path);
        ctx.stroke();
        for(const v of points) {
            const d=v[2]*cy+v[0]*sy, z=d*cx+v[1]*sx;
            if(z<=0) continue;
            const x=v[0]*cy-v[2]*sy,y=d*sx-v[1]*cx;
            const light=.56-.46*y-.33*x+.12*Math.sin(x*6+t);
            ctx.fillStyle=light>.85?"#d0fff2":light>.53?"#8bccce":light>.21?"#598fa3":"#33516d";
            const size=(.006+.008*z);
            ctx.fillRect(x-size*.5,y-size*.5,size,size);
        }
        disk(0,0,1,gradient(0,0,1,[0,"#040e1900"],[.80,"#050d1925"],[.97,"#65cce616"],[1,"#b7fff8a8"]));
        const arc=ctx.createLinearGradient(-1,-1,.86,.92);
        arc.addColorStop(0,"#eafff8");arc.addColorStop(.4,"#98e6ef33");arc.addColorStop(1,"#abbadd92");
        ctx.strokeStyle=arc;ctx.lineWidth=.004;ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.stroke();
        ctx.beginPath();ctx.lineWidth=.0026;
        for(let i=0;i<180;i++) {
            const a=i*tau/180, r=i%15===0?1.13:i%5===0?1.095:1.074;
            ctx.moveTo(1.055*Math.cos(a),1.055*Math.sin(a));
            ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
        }
        ctx.stroke();
        ctx.strokeStyle="#ffe4b291";ctx.lineWidth=.003;
        for (const [i,path] of routes.entries()) {
            ctx.beginPath();line(path);ctx.stroke();
            const j=Math.floor(72*((t*.17+i*.26)%1));
            const [x,y,z]=project(path[j]);
            if (z>0||x*x+y*y>1) beacon(x,y,.035);
        }
        const [x,y,z]=project(base);
        if(z>.01) {
            beacon(x,y,.115);
            ctx.beginPath();ctx.arc(x,y,.049+.011*Math.sin(t*2.7),0,tau);
            ctx.strokeStyle="#ffe6aa";ctx.lineWidth=.005;ctx.stroke();
            if(canvas.clientWidth>270) {
                const right=x<.38;
                const end=x+(right?.27:-.27);
                ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(end,y-.23);ctx.lineTo(end+(right?.18:-.18),y-.23);ctx.stroke();
                ctx.textAlign=right?"left":"right";ctx.font=".066px nbarchitekt, monospace";
                ctx.fillStyle="#fff6d5";ctx.shadowColor="#000";ctx.shadowBlur=6;
                ctx.fillText("GOTHENBURG",end,y-.28);
                ctx.shadowBlur=0;
            }
        }
    }
    function animate(now) {
        if(!running)return;
        if(now-last>=(hold?16:42))draw(now);
        if(!reduced.matches)frame=requestAnimationFrame(animate);
    }
    function resize() {
        const next=Math.min(1050,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
        if(next===pixels)return;
        pixels=canvas.height=canvas.width=next;
        refresh();
    }
    function refresh() {
        if(!running)return;
        cancelAnimationFrame(frame);
        draw(performance.now());
        if(!reduced.matches)frame=requestAnimationFrame(animate);
    }
    function sync() {
        const active=document.body.classList.contains("stilledev-contact-open") &&
           !document.body.classList.contains("stilledev-policy-open") &&
           !document.documentElement.hasAttribute("data-prelaunch-veil") && !document.hidden && canvas.clientWidth>0;
        if(active===running)return;
        running=active;
        if(!active) {cancelAnimationFrame(frame);return;}
        if(!started) {
            started=true;
            fetch("/assets/data/coast.json").then(r=>r.json()).then(data=>{
                for(let i=0;i<data.length;i+=2)points.push(unit(data[i]/100,data[i+1]/100));
                refresh();
            }).catch(()=>{started=false;});
        }
        resize();refresh();
    }
    const watcher=new MutationObserver(sync);
    watcher.observe(document.body,{attributes:true,attributeFilter:["class"]});
    watcher.observe(document.documentElement,{attributes:true,attributeFilter:["data-prelaunch-veil"]});
    new ResizeObserver(()=>{sync();if(running)resize();}).observe(canvas);
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",refresh);
    canvas.addEventListener("pointerdown",e=>{
        if(!e.isPrimary || e.button!==0)return;
        canvas.setPointerCapture(e.pointerId);
        hold=[e.clientX,e.clientY,yaw,pitch];
    });
    canvas.addEventListener("pointermove",e=>{
        if(!hold || !canvas.hasPointerCapture(e.pointerId))return;
        toYaw=hold[2]-(e.clientX-hold[0])*180/canvas.clientWidth;
        toPitch=Math.max(-74,Math.min(74,hold[3]+(e.clientY-hold[1])*130/canvas.clientHeight));
        if(reduced.matches) refresh();
    });
    canvas.addEventListener("lostpointercapture",()=>{hold=null;});
    shell.querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>{
        const turn=Number(button.dataset.turn);
        if(turn)toYaw+=turn*28;
        else {toYaw=2+360*Math.round((yaw-2)/360);toPitch=40;}
        if(reduced.matches)refresh();
    }));
    sync();
})();
