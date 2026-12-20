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
        document.querySelector(".studio-horizon").dataset.ink=palette;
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
})();
