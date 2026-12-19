// Orthographic solar globe. The land points are sampled from Natural Earth
// public-domain 1:110m data. Dragging only changes the local camera; the globe
// opens no menu, requests no location and sends no map or analytics traffic.
(() => {
    const canvas = document.querySelector("#studio-earth");
    const shell = canvas?.parentElement;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!ctx || !shell) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const rad = Math.PI / 180, tau = Math.PI * 2;
    const home = [11.97, 57.7];

    // Night-side city lights are decorative; there is no selectable gazetteer.
    const cityCoordinates = [
        [11.97, 57.7], [18.07, 59.33], [13.0, 55.6], [17.64, 59.86],
        [16.55, 59.61], [20.26, 63.83], [10.75, 59.91], [5.32, 60.39],
        [12.57, 55.68], [24.94, 60.17], [-21.9, 64.14], [-0.13, 51.51],
        [-6.26, 53.35], [4.9, 52.37], [13.4, 52.52], [11.58, 48.14],
        [2.35, 48.86], [8.54, 47.38], [16.37, 48.21], [14.42, 50.08],
        [21.01, 52.23], [24.75, 59.44], [-3.7, 40.42], [2.17, 41.39],
        [-9.14, 38.72], [12.5, 41.9], [-74.0, 40.71], [-71.06, 42.36],
        [-79.38, 43.65], [-123.12, 49.28], [-87.63, 41.88], [-97.74, 30.27],
        [-122.42, 37.77], [-118.24, 34.05], [-46.63, -23.55], [-58.38, -34.6],
        [55.27, 25.2], [18.42, -33.93], [103.82, 1.35], [114.17, 22.32],
        [139.7, 35.68], [126.98, 37.57], [151.21, -33.87], [144.96, -37.81],
    ];

    const points = [], routes = [], shores = [];
    const dialog = document.querySelector("#stilledev-conversation");
    const fly = document.querySelector("[data-orbit-flight]");
    let connection=null;
    let flight = null, opened = false, size = 0;
    const painted = [[],[],[],[],[],[],[]];
    const colours = ["#53728d","#628eac","#e4fff8","#9fdfdb","#69aab7","#fff4cd","#70e1d3"];
    let started = false, running = false, frame = 0, last = 0, hold = null;
    let yaw = 2, pitch = 40, toYaw = yaw, toPitch = pitch, drawnTurn = yaw;
    let sy, cy, sx, cx, pixels = 0;
    let solarAt = -Infinity, sun = null;
    let lightCanvas, lightContext, lightImage, lightKey = "";

    const clamp01 = value => Math.max(0, Math.min(1, value));
    const smooth = (from, to, value) => {
        const x = clamp01((value - from) / (to - from));
        return x * x * (3 - 2 * x);
    };

    function unit(lon, lat) {
        const c = Math.cos(lat * rad);
        return [c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad)];
    }
    function routeTo(destination) {
        const right = unit(destination[0], destination[1]);
        const dot = Math.max(-1, Math.min(1, base[0] * right[0] + base[1] * right[1] + base[2] * right[2]));
        const omega = Math.acos(dot), sinOmega = Math.sin(omega), path = [];
        if (omega < 1e-5) return Array.from({ length: 73 }, () => [...base]);
        for (let i = 0; i <= 72; i++) {
            const t = i / 72;
            const a = sinOmega < 1e-6 ? 1 - t : Math.sin((1 - t) * omega) / sinOmega;
            const b = sinOmega < 1e-6 ? t : Math.sin(t * omega) / sinOmega;
            const scale = 1 + .17 * Math.sin(Math.PI * t);
            path.push(base.map((v, k) => (v * a + right[k] * b) * scale));
        }
        return path;
    }
    const base = unit(...home);
    for (const city of [[-74, 40.71], [-21.9, 64.14], [55.27, 25.2], [139.7, 35.6], [-46.6, -23.55]]) routes.push(routeTo(city));

    function project([x, y, z]) {
        const d = z * cy + x * sy;
        return [x * cy - z * sy, d * sx - y * cx, d * cx + y * sx];
    }
    const cityNodes = cityCoordinates.map(([lon, lat]) => ({ point: unit(lon, lat), sun: 0 }));
    const grid = [];
    for (let lat = -75; lat <= 75; lat += 15) grid.push(Array.from({ length: 121 }, (_, i) => unit(i * 3, lat)));
    for (let lon = 0; lon < 360; lon += 15) grid.push(Array.from({ length: 61 }, (_, i) => unit(lon, i * 3 - 90)));

    // Deterministic instrumentation: no downloaded textures and no Math.random
    // changes between frames. Everything lives in the canvas' own square.
    let seed = 0x5711e;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const starBuckets = [
        { colour: "#d8e9ff45", points: [] }, { colour: "#d8e9ff91", points: [] },
        { colour: "#b9f7ef78", points: [] }, { colour: "#ffe4b887", points: [] }
    ];
    for (let i = 0; i < 105; i++) {
        const x = (random() - .5) * 2.48, y = (random() - .5) * 2.48;
        const size = i % 17 === 0 ? .007 : .0025 + random() * .0035;
        random(); // Keep the field's original deterministic spacing.
        const bucket = i % 9 === 0 ? 3 : i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
        starBuckets[bucket].points.push([x, y, size]);
    }
    const orbit = Array.from({ length: 241 }, (_, i) => {
        const a = i / 240 * tau, x = 1.16 * Math.cos(a), y = .46 * Math.sin(a);
        const tilt = -.31, c = Math.cos(tilt), s = Math.sin(tilt);
        return [x * c - y * s, x * s + y * c, .92 * Math.sin(a), a];
    });
    const ticks = Array.from({ length: 180 }, (_, i) => {
        const a = i * tau / 180, r = i % 15 === 0 ? 1.13 : i % 5 === 0 ? 1.095 : 1.074;
        return [1.055 * Math.cos(a), 1.055 * Math.sin(a), r * Math.cos(a), r * Math.sin(a)];
    });

    function solarPosition(date) {
        // NOAA's compact fractional-year approximation: more than sufficient
        // for a lighting terminator, including the equation of time and DST-free UTC.
        const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
        const gamma = tau / 365.2422 * (day - .5);
        const equation = 229.18 * (.000075 + .001868 * Math.cos(gamma) - .032077 * Math.sin(gamma) -
            .014615 * Math.cos(2 * gamma) - .040849 * Math.sin(2 * gamma));
        const declination = .006918 - .399912 * Math.cos(gamma) + .070257 * Math.sin(gamma) -
            .006758 * Math.cos(2 * gamma) + .000907 * Math.sin(2 * gamma) -
            .002697 * Math.cos(3 * gamma) + .00148 * Math.sin(3 * gamma);
        const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
        const lon = ((720 - minutes - equation) / 4 + 540) % 360 - 180;
        const lat = declination / rad;
        return { lon, lat, point: unit(lon, lat) };
    }
    function sunlight(point) {
        if (!sun) return 0;
        return point[0] * sun.point[0] + point[1] * sun.point[1] + point[2] * sun.point[2];
    }
    function updateSolar(ms) {
        if (sun && ms - solarAt < 60000) return;
        solarAt = ms; sun = solarPosition(new Date());
        for (const point of points) point[3] = sunlight(point);
        for (const node of cityNodes) node.sun = sunlight(node.point);
    }
    function ensurePaint() {
        if (lightCanvas) return;
        lightCanvas = document.createElement("canvas"); lightCanvas.width = lightCanvas.height = 96;
        lightContext = lightCanvas.getContext("2d");
        lightImage = lightContext.createImageData(96, 96);
    }
    function paintOcean(sunView) {
        ensurePaint();
        // The idle camera moves less than a tenth of a degree per frame. A
        // quantized view key avoids repainting an unchanged soft light field;
        // dragging still updates it immediately, at a fixed 96² cost.
        const key = `${Math.round(sunView[0] * 72)},${Math.round(sunView[1] * 72)},${Math.round(sunView[2] * 72)}`;
        if (key !== lightKey) {
            lightKey = key;
            const data = lightImage.data, n = lightCanvas.width;
            let hx = sunView[0], hy = sunView[1], hz = sunView[2] + 1;
            const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
            let offset = 0;
            for (let py = 0; py < n; py++) {
                const y = (py + .5) / n * 2 - 1;
                for (let px = 0; px < n; px++, offset += 4) {
                    const x = (px + .5) / n * 2 - 1, r2 = x * x + y * y;
                    if (r2 >= 1) { data[offset + 3] = 0; continue; }
                    const z = Math.sqrt(1 - r2), ndotl = x * sunView[0] + y * sunView[1] + z * sunView[2];
                    const day = smooth(-.17, .27, ndotl), diffuse = Math.max(0, ndotl);
                    const edge = 1 - z, rim = edge * edge * edge, limb = .72 + .28 * z;
                    let s = Math.max(0, x * hx + y * hy + z * hz);
                    s *= s; s *= s; s *= s; s *= s; s *= s; // s³² without pow()
                    const specular = s * day;
                    data[offset] = Math.min(255, (3 + 7 * day + 8 * diffuse) * limb + rim * (15 + 22 * day) + 78 * specular);
                    data[offset + 1] = Math.min(255, (8 + 24 * day + 27 * diffuse) * limb + rim * (13 + 104 * day) + 142 * specular);
                    data[offset + 2] = Math.min(255, (19 + 25 * day + 25 * diffuse) * limb + rim * (36 + 92 * day) + 146 * specular);
                    data[offset + 3] = Math.round(255 * clamp01((1 - Math.sqrt(r2)) * n * 1.4));
                }
            }
            lightContext.putImageData(lightImage, 0, 0);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(lightCanvas, -1, -1, 2, 2);
    }
    function line(path, from = 0, to = path.length) {
        let start = true;
        for (let i = from; i < to; i++) {
            const [x, y, z] = project(path[i]);
            if (z < 0 && x * x + y * y < 1) { start = true; continue; }
            if (start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            start = false;
        }
    }
    function strokeOrbit(front) {
        ctx.beginPath();
        let start = true;
        for (const [x, y, z] of orbit) {
            const visible = front ? z >= 0 : z < 0 && x * x + y * y >= 1;
            if (!visible) { start = true; continue; }
            if (start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            start = false;
        }
        ctx.stroke();
    }
    function disk(x, y, r, colour) {
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    }
    function gradient(x, y, r, ...stops) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        for (const [at, color] of stops) g.addColorStop(at, color);
        return g;
    }
    function beacon(x, y, k, cool = false) {
        const stops = cool
            ? [[0, "#eaffff"], [.18, "#8fffe1bd"], [.48, "#5eead448"], [1, "#5eead400"]]
            : [[0, "#fffcdd"], [.18, "#ffcf84b8"], [.48, "#ffad6340"], [1, "#ffb06300"]];
        disk(x, y, k, gradient(x, y, k, ...stops));
        disk(x, y, Math.max(.005, k * .15), cool ? "#eafffb" : "#fffde7");
    }
    function label(text, x, y, colour,unitPixels) {
        if (size <= 270 || y < -.84) return;
        const right = connection ? x>=0 : x<.20;
        const end = Math.max(-.62,Math.min(.62,x+(right ? .20 : -.20)));
        ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = .0025;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(end, y - .23); ctx.lineTo(end + (right ? .18 : -.18), y - .23); ctx.stroke();
        // Lay out at actual pixels. Fractional font sizes in globe units
        // round to different advances on WebKit and Chromium.
        ctx.setTransform(1,0,0,1,pixels*.5,pixels*.5);
        ctx.textAlign = right ? "left" : "right";
        const fontSize=Math.max(9,Math.min(12,size*.022))*pixels/size;
        ctx.font = fontSize+"px nbarchitekt, monospace";
        ctx.fillStyle = colour; ctx.shadowColor = "#000"; ctx.shadowBlur = 4;
        ctx.fillText(text,end*unitPixels,(y-.28)*unitPixels); ctx.restore();
    }
    // Polar oval on the *sphere*, with a second layer above the atmosphere.
    // Reproject each filament as the visitor turns the map, including the limb.
    const oval = Array.from({length:193},(_,i) => {
        const a=tau*i/192;
        return [Math.sin(a),Math.cos(a),a];
    });
    let signal=-10;
    const sendLight = () => { if (!reduced.matches && running) {signal=performance.now()/1000; wake(2140);} };
    for(const selector of [".studio-reach",".contact-notify-row"]){
        const node=document.querySelector(selector);
        node?.addEventListener("pointerenter",sendLight);
        node?.addEventListener("focusin",sendLight);
    }
    function polarLight(t) {
        const surge = 1-smooth(.2,2.1,t-signal);
        const band = [];
        for(const [sn,cs,a] of oval){
            const lat=1.169+.067*Math.sin(3*a+.32*t)+.028*Math.cos(8*a-.28*t);
            const c=Math.cos(lat), ray=[sn*c,Math.sin(lat),cs*c];
            const [x,y,z]=project(ray);
            const strength=(.25+.75*smooth(.28,-.38,sunlight(ray)))*(.74+.22*Math.sin(6*a+t));
            const length=.12+.05*Math.sin(10*a+.8*t)+.048*Math.cos(31*a+t);
            band.push([x,y,z,strength,length]);
        }
        ctx.save();
        ctx.globalCompositeOperation="lighter";
        for(const [height,width,tint] of [[.038,.106,"#0a403b57"],[.01,.026,"#19a58a94"],[.004,.005,"#8cffdebe"]]){
            ctx.beginPath();
            ctx.strokeStyle=tint;ctx.lineWidth=width;ctx.globalAlpha=.78+surge*.22;
            let start=true;
            for(const [x,y,z] of band){
                if(z<0 && (x*x+y*y)*(1+height*2)<1){start=true;continue;}
                const s=1+height;
                if(start) ctx.moveTo(x*s,y*s); else ctx.lineTo(x*s,y*s);
                start=false;
            }
            ctx.stroke();
        }
        // Group the curtains by brightness. Eight draws replace as many
        // as 386 separate strokes without losing their individual height.
        ctx.lineWidth=.009;
        for(let bandIndex=0;bandIndex<4;bandIndex++) {
            ctx.globalAlpha=(bandIndex+.5)*.25*(.54+.44*surge);
            for (const outer of [false,true]) {
                ctx.strokeStyle=outer?"#7457dc52":"#23cb9a81";
                ctx.beginPath();
                for (const [x,y,z,power,h] of band) {
                    if(z<-.12 || Math.min(3,Math.floor(power*4))!==bandIndex) continue;
                    const r=1+h*(1+.42*surge);
                    const a=outer?r:1, b=outer?r+.062:r;
                    ctx.moveTo(x*a,y*a);ctx.lineTo(x*b,y*b);
                }
                ctx.stroke();
            }
        }
        ctx.restore();
    }
    function relay(t){
        const bank=.62+.28*Math.sin(t*.43);
        ctx.fillStyle="#eac795";ctx.fillRect(-.088,-.003,.176,.006);
        for (const sign of [-1,1]){
            ctx.fillStyle="#9dccdb";ctx.fillRect(sign*.029,-.032*bank,sign*.066,.064*bank);
            for(let col=0;col<3;col++) for(let row=0;row<2;row++){
                ctx.fillStyle=col===1?"#25618d":"#192d57";
                ctx.fillRect(sign*(.032+col*.021),(-.029+row*.031)*bank,sign*.018,.026*bank);
            }
        }
        ctx.fillStyle="#b98451";ctx.fillRect(-.019,-.028,.038,.058);
        ctx.fillStyle="#ffe8b9";ctx.fillRect(-.016,-.028,.032,.024);
        ctx.fillStyle="#efeedd";ctx.fillRect(-.024,.029,.048,.009);
        disk(0,-.031,.009,"#f8fffe");
    }

    // An inclined brass meridian and its engraved minute divisions. The rear
    // and near parts straddle the actual earth pass, so the limb occludes it.
    function meridian(t,front) {
        const angle = -.68 + .065 * Math.sin(.26*t) + .002*(pitch-40);
        const c = Math.cos(angle), s = Math.sin(angle);
        const projection = .47+.1*Math.sin(t*.17+drawnTurn*rad);
        const baseAngle = front?0:Math.PI;
        ctx.save();
        ctx.rotate(angle);
        const metal = ctx.createLinearGradient(-1.21,0,1.21,0);
        for(const [p,col] of [[0,"#ffd9a8"],[.14,"#945a35"],[.24,"#ffffd8"],[.36,"#ba8851"],[.55,"#543733"],[.76,"#dda675"],[.88,"#fff4cd"],[1,"#e3ac69"]])
            metal.addColorStop(p,col);
        ctx.strokeStyle=metal;
        ctx.globalAlpha=front?.76:.48;
        for (const [radius,weight] of [[1.168,.003],[1.193,.009],[1.207,.0025]]) {
            ctx.lineWidth=weight;
            ctx.beginPath();
            for(let i=0;i<=105;i++){
                const a=baseAngle+Math.PI*i/105;
                const x=radius*Math.cos(a),y=projection*radius*Math.sin(a);
                if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
            }
            ctx.stroke();
        }
        ctx.lineWidth=.003;
        ctx.beginPath();
        for(let i=0;i<120;i++){
            const a=baseAngle+i*Math.PI/120;
            const x=Math.cos(a),y=projection*Math.sin(a);
            const length=i%10===0?.049:i%5===0?.032:.019;
            ctx.moveTo(x*1.193,y*1.193);ctx.lineTo(x*(1.193+length),y*(1.193+length));
        }
        ctx.stroke();
        ctx.restore();
        const theta=(t*.21+1.79)%tau;
        if((theta<Math.PI)===front) {
            const x=1.19*Math.cos(theta),y=projection*1.19*Math.sin(theta);
            beacon(x*c-y*s,x*s+y*c,.065);
        }
    }

    // On return to Gothenburg a front of light travels over the real coast.
    // The dot product is the cosine of spherical distance to the studio.
    let returnAt = -10;
    // A small satellite moon. Bake the relief once in local coordinates.
    // The craters have a lit lip and a shadow on opposite sides.
    let moon;
    function lunarSurface() {
        const image=document.createElement("canvas");
        const n=image.width=image.height=144;
        const surface=image.getContext("2d");
        const pixels=surface.createImageData(n,n);
        const basins=Array.from({length:38},()=>[random()*2-1,random()*2-1,.018+.16*random()**3]);
        for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
            const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1;
            const r=x*x+y*y;
            if(r>1) continue;
            const z=Math.sqrt(1-r);
            let light=Math.max(0,.82*x-.55*y+.14*z);
            let rock=.83+.11*Math.sin(13*x-6*y)*Math.sin(9*y+4*z)+.2*(random()-.5);
            for(const [u,v,b] of basins) {
                const dx=(x-u)/b,dy=(y-v)/b,rr=dx*dx+dy*dy;
                if(rr<1.17) rock+=rr>.71?.24*(dx-dy):-.19-.35*(dx-dy);
            }
            const value=rock*(.11+.95*light)+.075*(1-z);
            const k=(j*n+i)*4;
            pixels.data[k]=value*224;
            pixels.data[k+1]=value*235;
            pixels.data[k+2]=value*242+11;
            pixels.data[k+3]=255*clamp01((1-r)*40);
        }
        surface.putImageData(pixels,0,0);
        return image;
    }
    function drawMoon(t, travel) {
        const phase=.18*Math.sin(t*.12)+travel*tau;
        const x=-1.016*Math.cos(phase), y=.66*Math.cos(phase)+.68*Math.sin(phase);
        const radius=.116+.033*Math.sin(phase);
        if(travel>.5 && x*x+y*y<.76) return;
        disk(x,y,radius*1.6,gradient(x,y,radius*1.6,[0,"#adf5ff80"],[.63,"#9ccfff24"],[1,"#88ccee00"]));
        moon ||= lunarSurface();
        ctx.drawImage(moon,x-radius,y-radius,radius*2,radius*2);
    }
    function stopFlight(){
        flight=null;
        if(fly) {fly.textContent="Orbit Earth";fly.setAttribute("aria-pressed","false");}
    }
    function launch(ms,intro=false){
        if(reduced.matches) return;
        const end=2+360*Math.round((yaw-2)/360);
        flight={at:ms,duration:intro?2350:6600,from:intro?-57:yaw,
            to:intro?2:end+360,lat:intro?18:pitch,intro};
        if(!intro && fly) {fly.textContent="Stop orbit";fly.setAttribute("aria-pressed","true");}
    }
    fly?.addEventListener("click",()=>{
        if (flight && !flight.intro) stopFlight();
        else launch(performance.now());
        wake();
    });
    function updateFlight(ms) {
        if(!flight) return 0;
        const f=flight, k=clamp01((ms-f.at)/f.duration);
        const u=f.intro?1-(1-k)**3:smooth(0,1,k);
        yaw=toYaw=f.from+(f.to-f.from)*u;
        pitch=toPitch=f.lat+(40-f.lat)*u-(f.intro?0:56*Math.sin(Math.PI*u));
        if(k===1){
            stopFlight();
            signal=returnAt=ms/1000;
            wakeUntil=ms+2150;
        }
        return f.intro?0:u;
    }
    function draw(ms) {
        if (!pixels) return;
        if(reduced.matches && flight) stopFlight();
        const travel=updateFlight(ms);
        const t = reduced.matches ? 0 : ms * .001;
        const delta = Math.min(64, Math.max(0, ms - last)); last = ms;
        const damping = hold || reduced.matches ? 1 : 1 - Math.exp(-delta * .009);
        yaw += (toYaw - yaw) * damping; pitch += (toPitch - pitch) * damping;
        drawnTurn = yaw;
        sy = Math.sin(drawnTurn * rad); cy = Math.cos(drawnTurn * rad);
        sx = Math.sin(pitch * rad); cx = Math.cos(pitch * rad);
        updateSolar(ms);
        const sunView = project(sun.point);
        const scale = pixels * (.393-.038*Math.sin(travel*Math.PI));
        ctx.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
        ctx.clearRect(-1.3, -1.3, 2.6, 2.6);

        // A restrained deep field, then the rear half of one inclined orbit.
        // A small camera baseline separates the sky from the orbit. Reuse the
        // four pre-batched point sets; static and reduced-motion views stay still.
        for (let layer=0;layer<starBuckets.length;layer++) {
            const bucket=starBuckets[layer];
            const depth=reduced.matches?0:(layer+1)*.024;
            const dx=depth*Math.sin((yaw-home[0])*rad);
            const dy=depth*(Math.sin((pitch-home[1])*rad)+Math.sin(travel*Math.PI)*.65);
            ctx.fillStyle = bucket.colour; ctx.beginPath();
            for (const [x, y, size] of bucket.points) ctx.rect(x+dx-size/2,y+dy-size/2,size,size);
            ctx.fill();
        }
        ctx.strokeStyle = "#9edce326"; ctx.lineWidth = .0022; strokeOrbit(false);
        disk(0, 0, 1.24, gradient(0, 0, 1.24,
            [0, "#12253300"], [.72, "#76cded08"], [.805, "#8af9e836"], [.86, "#6388d516"], [1, "#76c9e400"]));
        // The fine edge of scattered light follows the solar vector as the
        // globe turns. Fall back to the north rim at a head-on projection.
        const azimuth = Math.atan2(sunView[1],sunView[0]);
        const limbX = Math.cos(azimuth), limbY = Math.sin(azimuth);
        const intensity = Math.hypot(sunView[0],sunView[1]);
        ctx.save();
        ctx.globalAlpha = .4+.6*intensity;
        for(const [width,colour,angle] of [[.11,"#55dbfa0c",.92],[.056,"#62f5e614",.74],[.021,"#9dfff244",.54],[.009,"#ddffffb0",.34]]){
            ctx.beginPath();ctx.arc(0,0,1.001,azimuth-angle,azimuth+angle);
            ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
        }
        ctx.restore();
        meridian(t,false);
        if (travel>.5) drawMoon(t, travel);
        ctx.save();
        ctx.globalAlpha=1;
        paintOcean(sunView);
        ctx.restore();

        ctx.lineWidth = .0019; ctx.strokeStyle = "#bfe9f32b"; ctx.beginPath();
        for (const path of grid) line(path);
        ctx.stroke();
        const age=t-returnAt;
        const echo=age>=0 && age<2.8 && !reduced.matches;
        const crest=Math.cos(1.11*age);
        // The extra contour follows the same orthographic projection and
        // disappears at the far limb. Keep subpixel coast details at every DPR.
        ctx.beginPath();
        for (const path of shores) line(path);
        ctx.strokeStyle="#77d8dabe";ctx.lineWidth=.0023;ctx.stroke();
        const counts = [0,0,0,0,0,0,0];
        for (const v of points) {
            const d = v[2] * cy + v[0] * sy, z = d * cx + v[1] * sx;
            if (z <= 0) continue;
            const x = v[0] * cy - v[2] * sy, y = d * sx - v[1] * cx;
            const day = smooth(-.16, .3, v[3]), directional = clamp01(.46 + v[3] * .5 - x * .1 - y * .13);
            let ink = day < .18 ? 0 : day < .48 ? 1 :
                directional > .72 ? 2 : directional > .43 ? 3 : 4;
            let size = (.006 + .009 * z) * (day < .18 ? .93 : 1);
            if(echo){
                const arc=v[0]*base[0]+v[1]*base[1]+v[2]*base[2];
                const near=Math.abs(arc-crest);
                if(near<.105){ink=near<.025?5:6;size*=1.42-4*near;}
            }
            const buffer=painted[ink], n=counts[ink];
            buffer[n]=x-size*.5; buffer[n+1]=y-size*.5; buffer[n+2]=size;
            counts[ink]=n+3;
        }
        for(let ink=0;ink<painted.length;ink++){
            const buffer=painted[ink];
            ctx.fillStyle=colours[ink];
            for(let i=0;i<counts[ink];i+=3) ctx.fillRect(buffer[i],buffer[i+1],buffer[i+2],buffer[i+2]);
        }

        // Cities wake up only on the night side. Three batched translucent
        // halos approximate a glow with three fills, not dozens of scaled sprites.
        const litCities = [];
        for (const node of cityNodes) {
            if (node.sun > .2) continue;
            const [x, y, z] = project(node.point);
            if (z <= .015) continue;
            const strength = smooth(.2, -.24, node.sun) * (.45 + .55 * z);
            litCities.push([x, y, .025 + .026 * strength, .0045 + .004 * strength]);
        }
        for (const [portion, colour] of [[1, "#ffb06010"], [.64, "#ffc4741c"], [.32, "#ffe0a34a"]]) {
            ctx.fillStyle = colour; ctx.beginPath();
            for (const [x, y, radius] of litCities) { ctx.moveTo(x + radius * portion, y); ctx.arc(x, y, radius * portion, 0, tau); }
            ctx.fill();
        }
        ctx.fillStyle = "#ffdda3d9"; ctx.beginPath();
        for (const [x, y, , core] of litCities) ctx.rect(x - core / 2, y - core / 2, core, core);
        ctx.fill();
        disk(0, 0, 1, gradient(0, 0, 1,
            [0, "#040e1900"], [.8, "#050d1918"], [.965, "#65cce612"], [1, "#b7fff86b"]));
        const arc = ctx.createLinearGradient(-sunView[0], -sunView[1], sunView[0], sunView[1]);
        arc.addColorStop(0, "#777fbf88"); arc.addColorStop(.46, "#789cab42"); arc.addColorStop(1, "#e5fff5e0");
        ctx.strokeStyle = arc; ctx.lineWidth = .0045; ctx.beginPath(); ctx.arc(0, 0, 1, 0, tau); ctx.stroke();

        polarLight(t);
        meridian(t,true);
        // A grazing point of white light and its two horizontal anamorphic flares.
        // The studio's signal travels out from the illuminated limb.
        const bass=reduced.matches ? 0 : (globalThis.StilledevMusic?.pulse?.()||0);
        const shine = .76+.12*Math.sin(t*.8)+.12*bass;
        ctx.save();
        ctx.globalCompositeOperation="lighter";
        const burn=ctx.createLinearGradient(-1.22,0,1.22,0);
        burn.addColorStop(0,"#ff954200");burn.addColorStop(.5,"#ffd28c88");burn.addColorStop(1,"#69f5ff00");
        ctx.strokeStyle=burn;
        const passage=(t*.105+.12)%1;
        for(let i=0;i<6;i++) {
            ctx.lineWidth=.002+i*.00065;
            ctx.globalAlpha=(1-i/6)*(.35+.55*bass);
            ctx.beginPath();
            ctx.arc(0,0,1.014+i*.012,passage*tau-.52+i*.02,passage*tau+.61-i*.07);
            ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.globalAlpha=shine*(.4+.6*intensity);
        beacon(limbX,limbY,.151,true);
        const beam=ctx.createLinearGradient(limbX-.245,0,limbX+.245,0);
        beam.addColorStop(0,"#95faff00");beam.addColorStop(.5,"#f4fffede");beam.addColorStop(1,"#86ddff00");
        ctx.fillStyle=beam;
        ctx.fillRect(limbX-.245,limbY-.001,.49,.0025);
        ctx.fillRect(limbX-.18,limbY+.009,.3,.0012);
        ctx.restore();
        ctx.strokeStyle = "#b2f5e582"; ctx.lineWidth = .0026; strokeOrbit(true);
        const satelliteIndex = Math.floor(((reduced.matches ? .14 : (t * .016 + .14) % 1)) * 240);
        const satellite = orbit[satelliteIndex], next = orbit[(satelliteIndex + 1) % 240];
        if (satellite[2] >= 0 || satellite[0] ** 2 + satellite[1] ** 2 >= 1) {
            for(let step=1;step<=11;step++){
                const [sx,sy,sz]=orbit[(satelliteIndex+240-step)%240];
                if(sz>=0 || sx*sx+sy*sy>=1) disk(sx,sy,.006*(1-step/13),"#b5ffefaf");
            }
            beacon(satellite[0], satellite[1], .048, true);
            ctx.save(); ctx.translate(satellite[0], satellite[1]);
            ctx.rotate(Math.atan2(next[1] - satellite[1], next[0] - satellite[0]));
            relay(t);
            ctx.restore();
        }

        ctx.strokeStyle = "#b6dce06b"; ctx.lineWidth = .0024; ctx.beginPath();
        for (const [x1, y1, x2, y2] of ticks) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
        ctx.stroke();

        // The studio's standing connections: hairline arcs with a short lit tail.
        if(connection) {
            const path=connection.path;
            const step=reduced.matches?72:Math.min(72,Math.floor(Math.max(0,t-connection.start)*49));
            ctx.lineWidth=.004; ctx.strokeStyle="#9cffef80"; ctx.beginPath(); line(path); ctx.stroke();
            ctx.lineWidth=.008; ctx.strokeStyle="#bffff1"; ctx.beginPath(); line(path,0,step+1); ctx.stroke();
            const [px,py,pz]=project(path[step]);
            if(pz>0) {
                beacon(px,py,.093,true);
                if(step===72 && Math.hypot(...project(base).slice(0,2).map((v,i)=>v-[px,py][i]))>.36)
                    label(connection.city.toUpperCase(),px,py,"#c3fff4",scale);
            }
        } else for (const [i, path] of routes.entries()) {
            ctx.beginPath(); ctx.strokeStyle = "#f5d7a45c"; ctx.lineWidth = .0024; line(path); ctx.stroke();
            const travel = (t-signal-i*.085)/1.52;
            const sending = travel >= 0 && travel < 1;
            const j = Math.floor(72 * (sending ? travel : (t * .12 + i * .23) % 1));
            ctx.beginPath(); ctx.strokeStyle = "#ffe6b3a8"; ctx.lineWidth = .0036;
            if(sending){ctx.lineWidth=.007;ctx.strokeStyle="#98fdea";}
            line(path, Math.max(0, j - (sending?18:7)), j + 1); ctx.stroke();
            const [x, y, z] = project(path[j]);
            if (z > 0 || x * x + y * y > 1) beacon(x, y, sending ? .064 : .03, sending);
        }
        const [x, y, z] = project(base);
        if (z > .01) {
            if(!reduced.matches) {
                const pulse=(t*.38)%1;
                ctx.save();ctx.globalAlpha=(1-pulse)*.67;
                ctx.strokeStyle="#ffe0a2";ctx.lineWidth=.004;
                ctx.beginPath();ctx.arc(x,y,.046+.19*pulse,0,tau);ctx.stroke();ctx.restore();
            }
            beacon(x, y, .115);
            ctx.beginPath(); ctx.arc(x, y, .049 + .011 * Math.sin(t * 2.7), 0, tau);
            ctx.strokeStyle = "#ffe6aa"; ctx.lineWidth = .0045; ctx.stroke();
            label("GOTHENBURG", x, y, "#fff6d5",scale);
        }
        if(travel<=.5) drawMoon(t,travel);
    }
    // No continuous draw at rest. Coalesce input events and let the display
    // sleep between the minute changes of the solar clock.
    let wakeUntil=0, solarTimer;
    function wake(ms=0) {
        if(!running) return;
        if(reduced.matches) {draw(performance.now());return;}
        wakeUntil=Math.max(wakeUntil,performance.now()+ms);
        if(!frame) frame=requestAnimationFrame(animate);
    }
    function animate(now) {
        frame=0;
        if(!running || reduced.matches) return;
        const due=now-last >= (size<460 ? 39 : 31);
        if(due) draw(now);
        const moving=Math.abs(yaw-toYaw)+Math.abs(pitch-toPitch)>.025;
        if(!due || flight || moving || now<wakeUntil) frame=requestAnimationFrame(animate);
    }
    function resize() {
        size=canvas.clientWidth;
        const next=Math.min(840, Math.round(size*Math.min(devicePixelRatio,size<460?1.35:1.55)));
        if(next===pixels) return;
        pixels=canvas.height=canvas.width=next;
        refresh();
    }
    function refresh() {
        if(!running) return;
        cancelAnimationFrame(frame);
        frame=0;
        draw(performance.now());
        if(!reduced.matches) wake();
    }
    function sync() {
        const active = !dialog?.open && document.body.classList.contains("stilledev-contact-open") &&
            !document.body.classList.contains("stilledev-policy-open") &&
            !document.documentElement.hasAttribute("data-prelaunch-veil") && !document.hidden && canvas.clientWidth > 0;
        if (active === running) return;
        running = active;
        if (!active) {
            hold=null; stopFlight(); cancelAnimationFrame(frame); frame=0;
            clearInterval(solarTimer);
            if(clock?.open) clock.close();
            return;
        }
        solarTimer=setInterval(refresh,60000);
        if (!opened) { opened=true; launch(performance.now(),true); }
        if (!started) {
            started = true;
            fetch("/assets/data/coast.json").then(r => r.json()).then(data => {
                for (let i = 0; i < data.length; i += 2) {
                    const point = unit(data[i] / 100, data[i + 1] / 100);
                    point[3] = sunlight(point); points.push(point);
                }
                refresh();
            }).catch(() => { started = false; });
            fetch("/assets/data/shore.json").then(r=>r.json()).then(data=>{
                for(const ring of data.rings) {
                    const path=[];
                    for(let i=0;i<ring.length;i+=2) path.push(unit(ring[i]/100,ring[i+1]/100));
                    shores.push(path);
                }
                refresh();
            }).catch(()=>{ /* The point map remains usable on its own. */ });
        }
        resize(); refresh();
    }
    const watcher = new MutationObserver(sync);
    if(dialog) watcher.observe(dialog,{attributes:true,attributeFilter:["open"]});
    watcher.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil"] });
    // Account for live status, form feedback and the post-launch layout
    // without measuring any HTML inside the globe's animation loop.
    const directory = document.querySelector("#stilledev-contact-directory");
    if (directory) new ResizeObserver(() => {
        if (!directory.hidden) shell.style.setProperty("--directory", directory.offsetHeight + "px");
    }).observe(directory);
    new ResizeObserver(() => { sync(); if (running) resize(); }).observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", refresh);
    canvas.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0 || document.documentElement.hasAttribute("data-prelaunch-veil")) return;
        stopFlight();
        canvas.setPointerCapture?.(event.pointerId);
        // Take over at the exact rendered angle without a visual jump.
        yaw = toYaw = drawnTurn; toPitch = pitch;
        hold = { x: event.clientX, y: event.clientY, yaw, pitch, id: event.pointerId };
    });
    canvas.addEventListener("pointermove", event => {
        if (!hold || event.pointerId !== hold.id || !canvas.hasPointerCapture(event.pointerId)) return;
        const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
        toYaw = hold.yaw - dx * 180 / size;
        toPitch = Math.max(-74, Math.min(74, hold.pitch + dy * 130 / size));
        wake(950);
    });
    canvas.addEventListener("pointerup", event => {
        if (!hold || event.pointerId !== hold.id) return;
        if (!reduced.matches && Math.abs(hold.yaw-toYaw)>8) returnAt=performance.now()/1000;
        // A press without movement is intentionally inert: only orbit, never pin or open UI.
        hold = null;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture?.(event.pointerId);
    });
    canvas.addEventListener("pointercancel", () => { hold = null; });
    canvas.addEventListener("lostpointercapture", () => { hold = null; });
    shell.querySelectorAll("button[data-turn]").forEach(button => button.addEventListener("click", () => {
        stopFlight();
        const turn = Number(button.dataset.turn);
        if (!reduced.matches) returnAt=performance.now()/1000;
        if (turn) toYaw += turn * 28;
        else { toYaw = 2 + 360 * Math.round((yaw - 2) / 360); toPitch = 40; }
        wake(950);
    }));
    const clock=document.querySelector("#call-clock");
    if(clock) {
        const studio="Europe/Stockholm";
        const cities=[
            ["Stockholm",studio,18.07,59.33],["London","Europe/London",-.13,51.51],
            ["Paris","Europe/Paris",2.35,48.86],["Berlin","Europe/Berlin",13.4,52.52],
            ["Helsinki","Europe/Helsinki",24.94,60.17],["Reykjavík","Atlantic/Reykjavik",-21.9,64.14],
            ["New York","America/New_York",-74,40.71],["Toronto","America/Toronto",-79.38,43.65],
            ["Chicago","America/Chicago",-87.63,41.88],["Los Angeles","America/Los_Angeles",-118.24,34.05],
            ["São Paulo","America/Sao_Paulo",-46.63,-23.55],["Cape Town","Africa/Johannesburg",18.42,-33.92],
            ["Dubai","Asia/Dubai",55.27,25.2],["Mumbai","Asia/Kolkata",72.88,19.08],
            ["Singapore","Asia/Singapore",103.82,1.35],["Tokyo","Asia/Tokyo",139.7,35.68],
            ["Sydney","Australia/Sydney",151.21,-33.87]
        ];
        const local=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const zone=clock.querySelector("#call-zone"), day=clock.querySelector("#call-date");
        const list=clock.querySelector(".call-list"), mail=clock.querySelector("#call-email");
        const format=(timeZone,opts)=>new Intl.DateTimeFormat("en-GB",{timeZone,...opts});
        const dateFormat={weekday:"short",day:"numeric",month:"short"};
        const timeFormat={hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
        const studioDay=format(studio,dateFormat), studioHour=format(studio,timeFormat);
        const myCity=cities.find(([,tz])=>tz===local);
        zone.add(new Option("Local · "+(myCity?.[0] || local.split("/").pop().replaceAll("_"," ")),local));
        for(const [city,tz] of cities) if(tz!==local) zone.add(new Option(city,tz));
        function align() {
            stopFlight();
            const city=cities.find(([,tz])=>tz===zone.value);
            connection=null;
            let lon=2,lat=40;
            if(city) {
                const path=routeTo(city.slice(2)), [x,y,z]=path[36];
                lon=Math.atan2(x,z)/rad; lat=Math.atan2(y,Math.hypot(x,z))/rad;
                connection={city:city[0],path,start:performance.now()/1000};
            }
            toYaw=lon+360*Math.round((yaw-lon)/360); toPitch=lat;
            wake(1640);
        }
        let choice=1;
        function slots(suggest=false) {
            // Derive the Swedish UTC offset at noon on the selected weekday,
            // not today. Each destination applies its own daylight saving rules.
            const noon=Number(day.value);
            const offset=Number(studioHour.format(noon).slice(0,2))-12;
            const theirs=format(zone.value,timeFormat), theirDate=format(zone.value,dateFormat);
            list.replaceChildren();
            let best=Infinity;
            [9,12,16].forEach((hour,i)=>{
                const at=noon+(hour-12-offset)*3600000;
                const button=document.createElement("button"), time=document.createElement("strong"), owner=document.createElement("span");
                time.textContent=theirs.format(at);
                owner.textContent=studioHour.format(at)+" SE";
                button.append(time,owner);
                const [hours,minutes]=time.textContent.split(":").map(Number);
                const score=Math.abs(hours+minutes/60-12);
                if(suggest && score<best){best=score;choice=i;}
                if(theirDate.format(at)!==studioDay.format(at)) {
                    const localDay=document.createElement("span");
                    localDay.textContent=theirDate.format(at);
                    time.append(localDay);
                }
                button.setAttribute("aria-label",time.textContent+" your time, "+studioHour.format(at)+" Gothenburg");
                button.onclick=()=>{
                    choice=i;
                    for(const sibling of list.children) sibling.setAttribute("aria-pressed",String(sibling===button));
                    const note="Hi Oliver,\n\nCould we talk on "+studioDay.format(at)+" "+new Date(at).getUTCFullYear()+" at "+studioHour.format(at)+" Gothenburg time? That’s "+theirDate.format(at)+" at "+theirs.format(at)+" in "+zone.value+".\n\nI’d like to discuss ";
                    const save=clock.querySelector("#call-save");
                    if (save) save.onclick=()=>{
                        const stamp=value=>new Date(value).toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
                        const data=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Stilledev//Studio call//EN",
                            "BEGIN:VEVENT","UID:studio-"+stamp(at)+"@stilledev.se","DTSTAMP:"+stamp(Date.now()),
                            "DTSTART:"+stamp(at),"DTEND:"+stamp(at+1800000),"STATUS:TENTATIVE","TRANSP:TRANSPARENT",
                            "SUMMARY:Proposed Stilledev call (unconfirmed)","DESCRIPTION:Email info@stilledev.se to confirm the proposed time.",
                            "END:VEVENT","END:VCALENDAR",""].join("\r\n");
                        const a=document.createElement("a");
                        a.href=URL.createObjectURL(new Blob([data],{type:"text/calendar;charset=utf-8"}));
                        a.download="stilledev-proposed-call.ics";a.click();
                        setTimeout(()=>URL.revokeObjectURL(a.href),10000);
                    };
                    mail.href="mailto:info@stilledev.se?subject=Proposed%20call&body="+encodeURIComponent(note);
                };
                list.append(button);
            });
            list.children[choice].click();
        }
        zone.onchange=()=>{align();slots(true);};
        day.onchange=()=>slots();
        document.querySelector("[data-plan-call]").onclick=()=>{
            const parts=Object.fromEntries(format(studio,{year:"numeric",month:"numeric",day:"numeric"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
            day.replaceChildren();
            for(let d=1;day.length<5;d++) {
                const noon=Date.UTC(+parts.year,+parts.month-1,+parts.day+d,12);
                if(new Date(noon).getUTCDay()%6) day.add(new Option(studioDay.format(noon),String(noon)));
            }
            clock.showModal();
            align();slots(true);
        };
        clock.querySelector("button").onclick=()=>clock.close();
        clock.onclose=()=>{
            connection=null;
            toYaw=2+360*Math.round((yaw-2)/360); toPitch=40; wake(980);
        };
        for(const type of ["pointerdown","click","keydown","wheel","touchstart","touchmove"])
            clock.addEventListener(type,event=>event.stopPropagation());
    }
    sync();
})();
