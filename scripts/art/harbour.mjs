// A small, deterministic illustration of the river looking toward Älvsborg.
// Draw once per exposure. No render loop, external tiles or location request.
const tau = Math.PI * 2;
const sea = 430;
const palettes = {
    jade:["#020d1c","#0a3044","#467b89","#6effbe","#78a6ff","#fff0ca"],
    iris:["#0c0a23","#25205b","#884775","#89eaff","#e888ff","#ffe4b9"],
    ember:["#080e23","#302654","#b86560","#ffac73","#f15499","#fff2b0"],
    morning:["#182743","#547797","#ffc396","#f5b1b2","#fff9dd","#fff9cb"],
    day:["#0d435e","#559eb2","#dfecdf","#fffce3","#b2ddec","#fffbea"]
};

function gradient(ctx,y,to,colors) {
    const g=ctx.createLinearGradient(0,y,0,to);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
}

export function paint(canvas,theme="jade",seed=41,sun=.68) {
    const ctx=canvas.getContext("2d",{alpha:false});
    if(!ctx) return false;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const [zenith,sky,haze,mint,blue,cream]=palettes[theme];
    const night=theme!=="day" && theme!=="morning";
    const ink=night?"#04101e":"#17374b";
    const s=canvas.width/1100;
    ctx.setTransform(s,0,0,s,0,0);
    function rect(x,y,w,h,color,alpha=1) {
        ctx.fillStyle=color;ctx.globalAlpha=alpha;ctx.fillRect(x,y,w,h);
    }
    function line(x,y,x2,y2,color,width=1,alpha=1) {
        ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    }
    function disc(x,y,r,color,alpha=1) {
        ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();
        ctx.arc(x,y,r,0,tau);ctx.fill();
    }
    function glow(x,y,r,color,a) {
        const g=ctx.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,color);g.addColorStop(1,color+"00");
        rect(x-r,y-r,2*r,2*r,g,a);
    }
    rect(0,0,1100,680,gradient(ctx,0,sea,[zenith,sky,haze]));
    const sx=night?812+random()*85:110+sun*880;
    const sy=night?116+random()*44:350-220*Math.sin(sun*Math.PI);
    glow(sx,sy,235,cream,.21);
    glow(sx,sy,76,cream,.26);
    disc(sx,sy,night?23:35,cream);
    if(night) {
        for(let i=0;i<1250;i++){
            const x=random()*1100,y=random()*355,r=random()**5;
            if(Math.hypot(sx-x,sy-y)<24)continue;
            disc(x,y,r*1.1+.36,"#f2feff",random()*.8+.17);
            if(r>.96){
                glow(x,y,10,"#acf7ff",.43);
                line(x-4,y,x+4,y,"#faffff",.65,.72);
                line(x,y-5,x,y+5,"#faffff",.65,.72);
            }
        }
        // Fine vertical filaments against two shifting folds of the aurora.
        const phase=random()*tau;
        ctx.globalCompositeOperation="screen";
        for(let band=0;band<2;band++) {
            for(let x=-90;x<1100;x+=1.3) {
                const f=x/1100, p=f*7+phase*.31+band*.73;
                const y=142+57*band+Math.sin(p)*73+Math.sin(p*2.83)*18+Math.sin(p*5.6)*6;
                const h=136+random()*64+Math.sin(p)*40;
                const color=band?blue:mint;
                const g=ctx.createLinearGradient(x,y-h,x,y+20);
                g.addColorStop(0,color+"00");g.addColorStop(.68,color+"65");
                g.addColorStop(.89,color+"df");g.addColorStop(1,color+"00");
                line(x,y+20,x+65,y-h,g,2.4,(.31+.14*Math.sin(1.7*p)+random()*.1)*(1-.83*f));
            }
        }
        ctx.globalCompositeOperation="source-over";
    }
    for(let i=0;i<155;i++){
        const x=random()*1200-75,y=180+random()*186;
        rect(x,y,random()*200,random()*2.5,cream,random()*.068);
    }
    glow(460,392,175,cream,.29);
    for(let layer=0;layer<3;layer++){
        for(let x=0;x<1100;x+=3) {
            const y=344+layer*25+11*Math.sin(x*.022)+13*Math.cos(x*.011+layer)+random()*8;
            rect(x,y,3,sea-y,ink,.2+layer*.13);
        }
    }
    const lights=[];
    function lamp(x,y,c=cream,r=1.35) {
        disc(x,y,r,c);glow(x,y,r*6,c,.43);
        if(random()>.66)lights.push([x,c]);
    }
    function block(x,y,w,color) {
        rect(x,y,w,sea-y,color);
        rect(x,y,w*.18,sea-y,"#415773",.23);
        for(let u=x+3;u<x+w-2;u+=5)
            for(let j=y+5;j<sea-3;j+=6)
                if(random()>.59)rect(u,j,2.3,1.9,random()>.5?cream:"#a2fbfd",.23+random()*.72);
    }
    for(let x=0;x<1100;x+=10) block(x,377+random()*46,random()*26+11,"#193047");
    // Karlatornet and the striped waterside office tower.
    block(810,237,33,ink);
    for(let i=0;i<153;i++) {
        const t=Math.sin(i/153*Math.PI);
        rect(805+t*9,237+i,9+8*t,1,"#517080",.82);
        rect(842-t*6,237+i,4,1,"#80b3b1",.64);
    }
    lamp(811,236,"#ff785a",2);
    block(914,308,34,ink);
    for(let n=0;n<10;n++) rect(914,308+n*9,34,4,"#bf684d",.86);
    rect(909,302,43,9,"#d99e83");rect(923,289,14,15,ink);
    for(let x=0;x<1100;x+=18)block(x,390+random()*35,random()*45+12,ink);
    for(const x of [710,1010,1064]) {
        line(x-14,418,x,349,ink,5);line(x+14,418,x,349,ink,5);
        line(x-30,352,x+66,320,ink,4);line(x,355,x,325,ink,4);
        line(x-30,352,x,325,ink);line(x,325,x+66,320,ink);
        line(x+51,326,x+51,362,ink);lamp(x+66,320,"#ff7250");
    }
    // Suspension bridge. The deck, catenaries, hangers and lamps share a span.
    const deck=x=>359+Math.pow((x-328)/100,2)*2.6;
    for(const x of [154,502]){
        for(const d of [0,20]) {
            rect(x+d-4,212,9,214,ink);
            rect(x+d+3,213,2,172,"#799292",.62);
            lamp(x+d,210,"#ff6441",1.9);
        }
        for(const y of [224,246,331,374])rect(x,y,21,6,ink);
        rect(x-12,407,55,22,ink);
    }
    for(let x=0;x<744;x++){
        const cable=x<154?219+(154-x)*.98:x>502?219+(x-502)*.77:337-118*((x-328)/174)**2;
        const y=deck(x);
        if(cable<y) {
            rect(x,cable,1,3,ink);
            if(x%10===0) line(x,cable,x,y,ink,.97,.9);
        }
        rect(x,y,1,10,ink);
        if(x%23===0){
            line(x,y,x,y-9,ink,1.35);lamp(x,y-9,cream,1.5);
        }
    }
    for(let i=0;i<136;i++)lamp(random()*1100,sea-random()*10,random()>.27?cream:"#93fbff",random()*1.45+.35);
    rect(0,sea,1100,250,gradient(ctx,sea,666,[sky,zenith,"#030e18"]));
    // Sample the painted skyline one horizontal slice at a time. Never sample
    // below the water line, so the reflection can't feed back into itself.
    for(let j=0;j<245;j++){
        ctx.globalAlpha=.5*(1-j/245);
        ctx.drawImage(canvas,0,(sea-1-j*1.61)*s,1099*s,s,random()*j*.13-6,sea+j,1100,1.1);
    }
    for(const [x,color] of lights.concat([[sx,cream],[sx,cream],[sx,cream]])) {
        for(let k=0;k<23;k++){
            const y=random()**2*170;
            rect(x+(random()-.5)*(y*.22+5),sea+y,random()*12+2,random()*1.8,color,(1-y/170)*random()*.7);
        }
    }
    for(let j=0;j<1700;j++){
        const y=random()*234;
        rect(random()*1100,sea+y,3+random()*42,random()*1.5,random()>.55?haze:ink,random()*.25);
    }
    // A small passenger ferry and its wake.
    const boat=540+random()*210;
    for(let n=0;n<34;n++)rect(boat-random()*190,490+random()*9,random()*57,1,"#bdfcee",random()*.46);
    rect(boat,467,130,24,ink);
    rect(boat+11,456,92,16,"#1f3849");rect(boat+75,451,29,7,ink);
    for(let j=0;j<14;j++)rect(boat+15+6*j,459,4,7,cream,.78+random()*.22);
    rect(boat,474,130,3,"#d99458");line(boat+60,456,boat+60,434,ink,2);
    lamp(boat+60,434,"#ff634a");lamp(boat+124,467,"#86ffe6",2);
    for(let i=0;i<130;i++)rect(boat+random()*122,493+random()*34,random()*10,1,cream,random()*.4);
    rect(0,505,1100,175,gradient(ctx,505,680,["#020b1400","#020b14e8"]));
    ctx.globalAlpha=1;
    return true;
}

// Run in a local browser on the repository origin. Save each returned WebP
// in assets/harbour/. No generator, image library or draw loop ships to users.
export async function* bake() {
    const canvas=document.createElement("canvas");
    function webp(file,quality) {
        return new Promise(resolve=>canvas.toBlob(blob=>resolve({file:file+".webp",blob}),"image/webp",quality));
    }
    for (const theme of ["jade","iris","ember"]) {
        canvas.width=2200;
        canvas.height=1360;
        paint(canvas,theme);
        const print=await webp(theme,.91);
        yield print;
        const bitmap=await createImageBitmap(print.blob);
        canvas.width=880;
        canvas.height=544;
        canvas.getContext("2d").drawImage(bitmap,0,0,880,544);
        bitmap.close();
        yield await webp(theme+"-small",.84);
    }
    canvas.width=1100;
    canvas.height=680;
    for(const [name,sun] of [["morning",.17],["day",.5],["afternoon",.8]]) {
        paint(canvas,name==="day"?"day":"morning",41,sun);
        yield await webp(name,.84);
    }
}
