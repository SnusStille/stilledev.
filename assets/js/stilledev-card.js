// The same canvas goes to the front of the card and the full-size PNG.
// All artwork and scan targets are local. Never pass on the current query or hash.
const skies = ["fjord", "eclipse", "glacier"];
const colors = ["#80ffe1", "#83c6ff", "#ffcb75", "#c5a5ff", "#ffb8a3"];
export function cardData(button, sky=document.documentElement.dataset.sky) {
    const { projectCard, cardTitle, cardNumber, cardLang } = button.dataset;
    if (projectCard && /^[a-z0-9-]+$/.test(projectCard)) {
        return {
            id: projectCard, name: cardTitle, number: cardNumber,
            url: "https://www.stilledev.se/oliver-stille/project/" + projectCard,
            accent: colors[Number(cardNumber)-1] || colors[0], project: true,
            image: "/assets/meta/objects/" + projectCard + ".webp",
            qr: "/oliver-profile/studio/cards/" + projectCard + ".png", de: cardLang === "de",
        };
    }
    const index = Math.max(0, skies.indexOf(sky));
    const id = skies[index];
    return {
        id, name: id[0].toUpperCase()+id.slice(1), number: "0"+(index+1),
        url: "https://www.stilledev.se/?sky="+id, accent: [colors[0],"#ffb27b",colors[1]][index],
        image: "/assets/meta/skies/"+id+".webp", qr: "/assets/meta/skies/"+id+".png",
    };
}

function paint(canvas, item, art, qr, seal) {
    const c = canvas.getContext("2d", { alpha: false });
    const color = item.accent;
    const series = item.project ? "LABS" : "SKY";
    c.fillStyle = "#040a14";
    c.fillRect(0,0,1600,960);
    function bloom(x,y,size,ink) {
        const g=c.createRadialGradient(x,y,0,x,y,size);
        g.addColorStop(0,ink);
        g.addColorStop(1,ink.slice(0,7)+"00");
        c.fillStyle=g;
        c.fillRect(x-size,y-size,size*2,size*2);
    }
    bloom(1160,422,980,color+"57");
    bloom(1570,700,780,item.id==="eclipse"?"#af287b65":"#324bc663");
    bloom(80,0,670,color+"20");
    let seed=762+Number(item.number);
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<1650;i++) {
        const x=random()*1600,y=random()*960,r=.55+random()**9*2.7;
        c.globalAlpha=(.1+.72*random())*Math.min(1,x/950);
        c.fillStyle="#ebffff";c.fillRect(x,y,r,r);
        if(r>2.9) bloom(x,y,17,color+"9b");
    }
    c.globalAlpha=1;
    // The lines cross behind the object, leaving the title and scan area clear.
    c.save();
    c.globalCompositeOperation="lighter";
    for(let i=0;i<90;i++) {
        c.beginPath();
        const q=i/90;
        for(let x=0;x<=1610;x+=8) {
            const y=684-.2*x+124*Math.sin(x*.006+q*2+seed*.000001)+q*171+65*Math.sin(x*.011-q*3);
            c.lineTo(x,y);
        }
        c.strokeStyle=color;
        c.globalAlpha=i%9===0?.37:.085;
        c.lineWidth=i%9===0?1.8:1;
        c.stroke();
    }
    c.restore();
    for(let i=0;i<3;i++){
        c.beginPath();
        c.ellipse(1180,448,388+80*i,334+78*i,-.49,0,Math.PI*2);
        c.strokeStyle=color+"44";c.lineWidth=1.5;
        c.setLineDash(i===1?[2,13]:[]);c.stroke();
    }
    c.setLineDash([]);
    const width=item.project?664:item.id==="fjord"?1130:994;
    c.drawImage(art,1170-width/2,458-width/2,width,width);
    const shade=c.createLinearGradient(0,0,868,0);
    shade.addColorStop(0,"#040e19f5");shade.addColorStop(.55,"#050d19c2");shade.addColorStop(1,"#040b1600");
    c.fillStyle=shade;c.fillRect(0,0,868,960);
    c.drawImage(seal,72,65,84,84);
    function label(text,x,y,size,ink="#f6ffff") {
        c.font=size+"px nbarchitekt, monospace";c.fillStyle=ink;c.fillText(text,x,y);
    }
    label("STILLEDEV",177,124,48);
    c.textAlign="right";
    label(series+"   /   "+item.number,1516,117,32,color);
    c.textAlign="left";
    label(item.project ? "STILLEDEV LABS" : "LIGHT STUDIES",84,307,27,color);
    const lines=item.name.split(" ");
    let size=lines.length>1?102:156;
    c.font="520 "+size+"px CardInter, sans-serif";
    size=Math.min(size,Math.floor(size*728/Math.max(...lines.map(s=>c.measureText(s).width))));
    c.font="520 "+size+"px CardInter, sans-serif";
    c.letterSpacing=-.055*size+"px";
    c.fillStyle="#f1fbff";
    lines.forEach((s,i)=>c.fillText(s,75,336+size*(i+.83)));
    c.letterSpacing="0px";
    c.fillStyle="#fff";c.beginPath();c.roundRect(80,624,256,256,18);c.fill();
    c.imageSmoothingEnabled=false;
    const q=qr.naturalWidth*.6;
    c.drawImage(qr,208-q/2,752-q/2,q,q);
    label("STILLEDEV.SE",379,749,32);
    label("GOTHENBURG   /   SE",379,798,24,color);
    c.textAlign="right";
    label("57°42′ N    11°58′ E",1516,870,26,"#d4e4ec");
    c.beginPath();c.roundRect(18,18,1564,924,44);
    c.strokeStyle=color+"73";c.lineWidth=2;c.stroke();
}

async function load(src) {
    const image=new Image();
    image.src=src;
    await image.decode();
    return image;
}

export async function openCard(trigger) {
    if (!trigger.isConnected || document.getElementById("studio-share")) return;
    const item=cardData(trigger);
    const tr=(en,de)=>item.de?de:en;
    const dialog=document.createElement("dialog");
    dialog.id="studio-share";
    dialog.dataset.lenisPrevent="";
    dialog.setAttribute("aria-labelledby","share-heading");
    dialog.style.setProperty("--ink",item.accent);
    dialog.innerHTML=`
        <div class="card-title">
            <h2 id="share-heading"></h2>
            <button type="button" class="card-close" aria-label="${tr('Close','Schließen')}" autofocus>×</button>
        </div>
        <button type="button" class="card-view" aria-pressed="false" disabled>
            <span class="card-rotor">
                <span class="card-face">
                    <canvas width="1600" height="960" aria-hidden="true"></canvas>
                </span>
                <span class="card-back"><img alt=""></span>
            </span>
        </button>
        <button type="button" class="card-flip" disabled>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 17c-3-1-5-3-5-5 0-3.5 5-6 11-6s11 2.5 11 6-5 6-11 6H9m4-4-4 4 4 4"/></svg>
            <span></span>
        </button>
        <div class="card-actions">
            <button type="button" class="card-save" disabled>${tr("Save PNG","PNG speichern")} ↓</button>
            <button type="button" class="card-copy">${tr("Copy link","Link kopieren")}</button>
            <button type="button" data-share-native hidden>${tr("Share","Teilen")} ↗</button>
        </div>
        <div class="card-status" role="status"></div>`;
    const el=s=>dialog.querySelector(s);
    const status=el("[role=status]"), view=el(".card-view"), flip=el(".card-flip");
    const save=el(".card-save"), native=el("[data-share-native]"), canvas=el("canvas");
    el("h2").textContent=item.name+"  /  "+(item.project?tr("Project card","Projektkarte"):tr("Sky card","Himmelskarte"));
    const showCode=back=> {
        view.setAttribute("aria-pressed",String(back));
        el(".card-flip span").textContent=back?tr("Show artwork","Motiv anzeigen"):tr("Enlarge QR code","QR-Code vergrößern");
    };
    view.setAttribute("aria-label",tr("Flip card","Karte wenden"));
    view.onclick=flip.onclick=()=>showCode(view.getAttribute("aria-pressed")!=="true");
    showCode(false);
    el(".card-close").onclick=()=>dialog.close();
    el(".card-copy").onclick=async()=>{
        try {
            await navigator.clipboard.writeText(item.url);
            status.textContent=tr("Link copied","Link kopiert");
        } catch { status.textContent=item.url; }
    };
    if (navigator.share) {
        native.hidden=false;
        native.onclick=async()=>{
            try { await navigator.share({ title:"Stilledev · "+item.name, url:item.url }); }
            catch(err) { if(err.name!=="AbortError") status.textContent=item.url; }
        };
    }
    save.onclick=()=>{
        save.disabled=true;
        canvas.toBlob(blob=>{
            save.disabled=false;
            if (!dialog.open) return;
            if (!blob) { status.textContent=tr("Could not save this image.","Speichern fehlgeschlagen.");return; }
            const a=document.createElement("a");
            a.download="Stilledev-"+item.id+".png";
            a.href=URL.createObjectURL(blob);a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        });
    };
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const reset=()=>{
        for(const key of ["--rx","--ry","--shine"]) view.style.removeProperty(key);
    };
    view.onpointermove=e=>{
        if(e.pointerType!=="mouse" || motion.matches || view.getAttribute("aria-pressed")==="true") return;
        const box=view.getBoundingClientRect();
        const x=(e.clientX-box.left)/box.width, y=(e.clientY-box.top)/box.height;
        view.style.setProperty("--rx", (0.5-y)*14+"deg");
        view.style.setProperty("--ry",(x-.5)*16+"deg");
        view.style.setProperty("--shine",x*100+"%");
    };
    view.onpointerleave=reset;
    for (const type of ["pointerdown","pointerup","click","mousedown","mouseup","keydown","keyup","wheel","touchstart","touchmove"]) {
        dialog.addEventListener(type,e=>e.stopPropagation());
    }
    // A project may disappear on Back, or Contact may close on a scene change.
    const watch=new MutationObserver(()=>{
        if(!trigger.isConnected || trigger.closest("[hidden]")) dialog.close();
    });
    watch.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
    const closeContact=e=>{ if (!e.detail && trigger.id==="open-studio-share") dialog.close(); };
    window.addEventListener("stilledev-contact-change",closeContact);
    dialog.onclose=()=>{
        watch.disconnect();
        window.removeEventListener("stilledev-contact-change",closeContact);
        dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
    status.textContent=tr("Preparing card…","Karte wird erstellt…");
    try {
        const [art,qr,seal]=await Promise.all([load(item.image),load(item.qr),load("/assets/meta/objects/seal.webp"),
            document.fonts.load("520 110px CardInter"), document.fonts.load("32px nbarchitekt")]);
        if (!dialog.open) return;
        el(".card-back img").src=item.qr;
        paint(canvas,item,art,qr,seal);
        dialog.dataset.ready="";
        save.disabled=view.disabled=flip.disabled=false;
        status.textContent="";
    } catch { status.textContent=item.url; }
}
