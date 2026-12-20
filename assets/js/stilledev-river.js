(() => {
    "use strict";
    const night=document.querySelector("#launch-night");
    const find=selector=>night.querySelector(selector);
    const swatches=[...night.querySelectorAll("[data-ink]")];
    const scene=find("#night-scene");
    const dateStamp=find(".night-print strong");
    const asset=name=>"/assets/harbour/"+name+".webp";
    let palette="jade", source=null, launch=null;
    const dateInSweden=new Intl.DateTimeFormat("de-DE",{
        timeZone:"Europe/Stockholm",day:"2-digit",month:"2-digit",year:"numeric"
    });
    function setInk(button) {
        palette=button.dataset.ink;
        for(const swatch of swatches) swatch.setAttribute("aria-pressed",String(swatch===button));
        find(".night-editions span").textContent="0"+(1+swatches.indexOf(button))+" / "+palette;
        scene.src=asset(palette+"-small");
        document.querySelector(".river-lights").style.setProperty("--river-image","url("+scene.src+")");
    }
    for(const button of swatches) button.onclick=()=>setInk(button);
    const moon='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z"/><path d="M17 3v6m-3-3h6m0 4v2m-1-1h2"/></svg>';
    function trigger(parent,cls) {
        const button=document.createElement("button");
        button.type="button";
        button.className=cls;
        button.title="Open launch night postcard";
        button.setAttribute("aria-label",button.title);
        button.setAttribute("aria-haspopup","dialog");
        button.setAttribute("aria-controls","launch-night");
        button.innerHTML=moon;
        button.onclick=()=>{
            if(!launch) return;
            if(!scene.hasAttribute("src")) setInk(swatches[0]);
            find('[role="status"]').textContent="";
            night.showModal();
        };
        if(cls==="night-open") parent.prepend(button);
        else parent.append(button);
        return button;
    }
    const header=trigger(document.querySelector(".studio-basic-bar"),"launch-chip");
    const contact=trigger(document.querySelector(".atlas-controls"),"launch-chip");
    function refresh() {
        const iso=source?.getAttribute("data-launch-time");
        if(launch===iso) return;
        launch=iso && Number.isFinite(Date.parse(iso)) ? iso : undefined;
        header.hidden=contact.hidden=!launch;
        if(!launch) {
            if(night.open) night.close();
            return;
        }
        const at=new Date(launch);
        dateStamp.textContent=dateInSweden.format(at);
        for(const btn of [header,contact]) {
            btn.innerHTML=moon+" "+dateStamp.textContent;
            btn.setAttribute("aria-label",btn.title+", "+dateStamp.textContent);
        }
        const local=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        find("#night-local span").textContent=local.split("/").pop().replaceAll("_"," ");
        night.querySelectorAll("time").forEach((time,i)=>{
            time.dateTime=launch;
            time.textContent=at.toLocaleString("en-GB",{timeZone:i?local:"Europe/Stockholm",
                day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
        });
    }
    // The existing gate owns the release instant, including any server corrections.
    const changes=new MutationObserver(refresh);
    function attach(){
        const date=document.querySelector(".prelaunch-countdown-date");
        if(source!==date) {
            source=date;
            changes.disconnect();
            if(date) changes.observe(date,{attributes:true,attributeFilter:["data-launch-time"]});
        }
        refresh();
        const actions=document.querySelector(".prelaunch-release-actions");
        if(actions && !actions.querySelector(".night-open")) trigger(actions,"night-open");
    }
    new MutationObserver(records=>{
        for(const record of records) {
            for(const node of [...record.addedNodes,...record.removedNodes]) {
                if(node.matches?.(".prelaunch-countdown, .prelaunch-release-actions")) return attach();
            }
        }
    }).observe(document.body,{childList:true});
    attach();
    find("#night-close").onclick=()=>night.close();
    find("#night-calendar").onclick=()=>document.querySelector(".prelaunch-calendar")?.click();
    for(const type of ["pointerdown","click","keydown","wheel","touchstart","touchmove"])
        night.addEventListener(type,event=>event.stopPropagation());

    // Only fetch the print resolution when the visitor requests a keepsake.
    const save=find("#night-save");
    save.onclick=async()=>{
        save.disabled=true;
        const status=find('[role="status"]');
        status.textContent="";
        const edition=palette, stamp=dateStamp.textContent;
        try {
            const image=new Image();
            image.src=asset(edition);
            await Promise.all([image.decode(),document.fonts.load("52px nbarchitekt")]);
            const canvas=document.createElement("canvas");
            canvas.width=2200;
            canvas.height=1360;
            const ctx=canvas.getContext("2d");
            ctx.drawImage(image,0,0);
            ctx.fillStyle="#effffc";
            ctx.font="52px nbarchitekt, monospace";
            ctx.fillText("STILLEDEV.SE",96,1252);
            ctx.textAlign="right";
            ctx.font="92px nbarchitekt, monospace";
            ctx.fillText(stamp,2104,1252);
            const blob=await new Promise(resolve=>canvas.toBlob(resolve));
            if(!blob || !night.open || stamp!==dateStamp.textContent) throw new Error();
            const link=document.createElement("a");
            link.href=URL.createObjectURL(blob);
            link.download="Stilledev-"+edition+"-"+stamp+".png";
            link.click();
            setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        } catch {
            status.textContent="Couldn’t save the card. Please try again.";
        } finally { save.disabled=false; }
    };
    const clock=document.querySelector("#call-clock");
    if(clock) {
        const studio="Europe/Stockholm";
        const cities=[
            ["Stockholm",studio],["London","Europe/London"],
            ["Paris","Europe/Paris"],["Berlin","Europe/Berlin"],
            ["Helsinki","Europe/Helsinki"],["Reykjavík","Atlantic/Reykjavik"],
            ["New York","America/New_York"],["Toronto","America/Toronto"],
            ["Chicago","America/Chicago"],["Los Angeles","America/Los_Angeles"],
            ["São Paulo","America/Sao_Paulo"],["Cape Town","Africa/Johannesburg"],
            ["Dubai","Asia/Dubai"],["Mumbai","Asia/Kolkata"],
            ["Singapore","Asia/Singapore"],["Tokyo","Asia/Tokyo"],
            ["Sydney","Australia/Sydney"],["Auckland","Pacific/Auckland"]
        ];
        const local=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const zone=clock.querySelector("#call-zone"), day=clock.querySelector("#call-date");
        const mail=clock.querySelector("#call-email");
        const format=(timeZone,opts)=>new Intl.DateTimeFormat("en-GB",{timeZone,...opts});
        const dateFormat={weekday:"short",day:"numeric",month:"short"};
        const timeFormat={hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
        const studioDay=format(studio,dateFormat), studioHour=format(studio,timeFormat);
        const myCity=cities.find(([,tz])=>tz===local);
        zone.add(new Option(myCity?.[0] || local.split("/").pop().replaceAll("_"," "),local));
        for(const [city,tz] of cities) if(tz!==local) zone.add(new Option(city,tz));
        const slider=clock.querySelector("#call-slot");
        const sky=clock.querySelector(".call-sky");
        const match=clock.querySelector("#call-match");
        slider.oninput=()=>slots();
        match.onclick=()=>{slots(true);slider.focus();};
        function slots(suggest=false) {
            const noon=Number(day.value);
            // Stockholm offset on the requested working day, not the current day.
            const offset=Number(studioHour.format(noon).slice(0,2))-12;
            const start=noon-(3+offset)*3600000;
            const theirs=format(zone.value,timeFormat), theirDate=format(zone.value,dateFormat);
            const timeAt=i=>start+i*1800000;
            let best=Infinity, pick=0;
            for(let i=0;i<=Number(slider.max);i++) {
                const localTime=timeAt(i);
                const [h,m]=theirs.format(localTime).split(":").map(Number);
                const weekend=/^(Sat|Sun)/.test(theirDate.format(localTime));
                const score=Math.abs(h+m/60-12)+(weekend?24:0);
                if(score<best){best=score;pick=i;}
            }
            if(suggest) slider.value=pick;
            const choice=Number(slider.value), at=timeAt(choice);
            match.dataset.suggested=String(choice===pick);
            match.textContent=choice===pick?"Suggested time":"Suggest a time";
            slider.style.setProperty("--elapsed",choice/Number(slider.max)*100+"%");
            const city=zone.selectedOptions[0].text;
            const localLabel=theirDate.format(at)===studioDay.format(at)?city:city+" · "+theirDate.format(at);
            clock.querySelector("#call-studio").textContent=studioHour.format(at);
            clock.querySelector("#call-local strong").textContent=theirs.format(at);
            clock.querySelector("#call-local span").textContent=localLabel;
            slider.setAttribute("aria-valuetext",studioHour.format(at)+" Gothenburg, "+theirs.format(at)+" "+localLabel);
            // Illustrative winter twilight at the ends of the studio day.
            const winter=[0,1,10,11].includes(new Date(noon).getUTCMonth());
            const light=choice<3?"morning":choice<11?"day":winter && choice>=14?"iris-small":"afternoon";
            sky.style.backgroundImage="url("+asset(light)+")";
            sky.style.backgroundPosition="center "+(47+choice*.8)+"%";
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
                a.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(data);
                a.download="stilledev-proposed-call.ics";a.click();
            };
            mail.href="mailto:info@stilledev.se?subject=Proposed%20call&body="+encodeURIComponent(note);
        }
        zone.onchange=()=>{slots(true);};
        day.onchange=()=>slots(match.dataset.suggested==="true");
        document.querySelector("[data-plan-call]").onclick=()=>{
            const parts=Object.fromEntries(format(studio,{year:"numeric",month:"numeric",day:"numeric"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
            day.replaceChildren();
            for(let d=1;day.length<15;d++) {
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
