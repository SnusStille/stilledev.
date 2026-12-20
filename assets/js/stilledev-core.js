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
    const clock=document.querySelector("#call-clock");
    if(clock) {
        const studio="Europe/Stockholm";
        const cities=[
            ["Stockholm",studio,18.07,59.33],["London","Europe/London"],
            ["Paris","Europe/Paris"],["Berlin","Europe/Berlin"],
            ["Helsinki","Europe/Helsinki"],["Reykjavík","Atlantic/Reykjavik"],
            ["New York","America/New_York"],["Toronto","America/Toronto"],
            ["Chicago","America/Chicago"],["Los Angeles","America/Los_Angeles"],
            ["São Paulo","America/Sao_Paulo"],["Cape Town","Africa/Johannesburg"],
            ["Dubai","Asia/Dubai"],["Mumbai","Asia/Kolkata"],
            ["Singapore","Asia/Singapore"],["Tokyo","Asia/Tokyo"],
            ["Sydney","Australia/Sydney"]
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
        zone.onchange=()=>{slots(true);};
        day.onchange=()=>slots();
        document.querySelector("[data-plan-call]").onclick=()=>{
            const parts=Object.fromEntries(format(studio,{year:"numeric",month:"numeric",day:"numeric"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
            day.replaceChildren();
            for(let d=1;day.length<5;d++) {
                const noon=Date.UTC(+parts.year,+parts.month-1,+parts.day+d,12);
                if(new Date(noon).getUTCDay()%6) day.add(new Option(studioDay.format(noon),String(noon)));
            }
            clock.showModal();
            slots(true);
        };
        clock.querySelector("button").onclick=()=>clock.close();
        clock.onclose=()=>document.querySelector("[data-plan-call]").focus({preventScroll:true});
        for(const type of ["pointerdown","click","keydown","wheel","touchstart","touchmove"])
            clock.addEventListener(type,event=>event.stopPropagation());
    }
})();
