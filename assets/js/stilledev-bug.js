// The movie's firefly.inc puppet. Eight idle poses, two wing cycles and a sleeping sequence.
// Each frame is prelit. There is no second renderer, microphone or networked assistant.
(() => {
    if (document.getElementById("stille-bug") || window.StilledevPolicyEntry) return;
    const $ = s=>document.querySelector(s);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const labs=!!document.querySelector("script[data-bug=labs]");
    const bud=!!document.querySelector("script[data-bug=budai]");
    const get=key=>{try{return sessionStorage.getItem("stilledev.bug."+key);}catch{return null;}};
    const save=(key,v)=>{try{sessionStorage.setItem("stilledev.bug."+key,String(v));}catch{/* Storage optional. */}};
    const continuity=()=>window.StilledevPreferences?.remembersAudio()===true;
    let joke=continuity()?Number(get("joke"))||0:0;
    window.addEventListener("stilledev-audio-preference",()=>{
        if(continuity())return;
        try{for(const key of ["side","joke"])sessionStorage.removeItem("stilledev.bug."+key);}catch{}
    });
    let hidden=get("hidden")==="true", quiet=get("quiet")==="true";
    const actor=document.createElement("button"), note=document.createElement("section");
    actor.id="stille-bug"; actor.hidden=true; actor.type="button";
    actor.setAttribute("aria-label","Meet Bug · A feature, not a bug");
    actor.setAttribute("aria-controls","stille-bug-copy");
    actor.setAttribute("aria-expanded","false");
    actor.innerHTML="<span></span>";
    const sprite=actor.firstElementChild;
    note.id="stille-bug-copy"; note.hidden=true;
    note.setAttribute("aria-label","Bug");
    note.innerHTML='<b>BUG</b><p aria-live="polite"></p><button>Next tip</button><button>Show me</button><button>Mute</button><button title="Shift + B brings Bug back">Hide</button><button aria-label="Close Bug">×</button>';
    const [more,show,mute,hide,exit]=note.querySelectorAll("button");
    const text=note.querySelector("p");
    document.body.append(actor,note);
    const stage=document.documentElement;
    let x,y,flight,wing,idle,nap,land,frame,scene="",hint,index=0,asleep=false, pose=0;
    const shots=["I'm a feature. Allegedly.","Not all bugs need fixing.","Oliver told me not to touch that.","I was in the clipboard. Long story."];
    function context() {
        if(bud) return new URLSearchParams(location.search).get("mode")||"chat";
        if(labs) return location.pathname.split("/project/")[1]||"labs";
        if(document.body.classList.contains("stilledev-contact-open")) return "contact";
        if(location.pathname.startsWith("/work") || $('[data-home-intro]:not([data-visible])') && window.AppState?.get?.("ViewController/work")) return "work";
        return "home";
    }
    function tips() {
        if(bud) {
            if(scene==="quick") return [["Start with what went wrong. Keep your password to yourself.","#composer textarea"],["Try a draft first. Nothing gets sent until you press send.","#suggest button"]];
            if(scene==="custom") return [["Who is it for, and what should they be able to do? Start there.","#composer textarea"],["Pick an example to shape your brief.","#suggest button"]];
            if(scene==="build") return [["Describe one page first. You can refine it after the first build.","#composer textarea"]];
            return [["Tell BudAI your idea. A rough sentence is enough.","#composer textarea"],["Try Shape my prompt to turn a thought into a useful question.",'[data-do="prompt"]'],["Looking for a past chat? Try search.",".jump"]];
        }
        if(labs) return scene==="launch-check" ? [["Choose a launch type. The checklist changes with it.","select, .launch button"]] :
            [["Pick a project to see what’s inside. I usually start with the moving parts.",".project-hero-button, .start, a[href*='/project/']"],["Listen closely. The lights are keeping time.","[data-portfolio-sound]"]];
        if(scene==="contact") return [["Compare your time with Oliver’s before you propose a call.","[data-plan-call]"],["I deliver tips. This goes straight to Oliver.",".studio-reach a"]];
        if(scene==="work") return [["Four projects. One extremely small quality inspector.","[data-open-conversation]"],["Need help choosing? Ask a question here.","[data-open-conversation]"]];
        return [["Welcome to Stilledev. Scroll to explore. I’ll fly.","[data-home-intro]"],["Want to find Oliver? Look for Contact.","[aria-label='Contact' i]"]];
    }
    function draw(n) {
        pose=n;
        sprite.style.backgroundPosition=(n%8*100/7)+"% "+(Math.floor(n/8)*100/3)+"%";
    }
    function stop() {
        clearTimeout(idle);clearTimeout(nap);clearInterval(wing);clearTimeout(land);
        flight?.cancel();flight=null;actor.removeAttribute("aria-busy");
    }
    function rest() {
        clearTimeout(idle);clearTimeout(nap);clearTimeout(land);
        asleep=false;draw(0);
        if(reduced.matches||quiet||actor.hidden||!note.hidden) return;
        function blink() {
            if(asleep||flight) return;
            draw(7);land=setTimeout(()=>{if(!asleep)draw(0);},125);
            idle=setTimeout(blink,3800+Math.random()*4900);
        }
        idle=setTimeout(blink,2600+Math.random()*2200);
        nap=setTimeout(()=>{
            asleep=true;clearTimeout(idle);clearTimeout(land);
            let f=24;
            function nod(){draw(f++);if(f<32)land=setTimeout(nod,82);}
            nod();
        },24500);
    }
    const at=(a,b)=>"translate3d("+Math.round(a)+"px,"+Math.round(b)+"px,0)";
    function fly(a,b) {
        stop();
        const fromX=x??(continuity()&&get("side")==="left"?0:innerWidth-74),fromY=y??Math.min(b+46,innerHeight-80);
        x=a;y=b;actor.style.transform=at(x,y);actor.hidden=false;
        if(quiet||reduced.matches||!actor.animate||Math.hypot(x-fromX,y-fromY)<22) {rest();return;}
        actor.setAttribute("aria-busy","true");
        const direction=x>fromX?1:-1;
        const arc=Math.min(68,Math.max(14,Math.abs(fromX-x)*.16));
        const first=direction>0?8:16;
        let i=0;draw(first);
        wing=setInterval(()=>draw(first+(++i%8)),54);
        flight=actor.animate([
          {transform:at(fromX,fromY)+" rotate(0deg)"},
          {transform:at(.64*fromX+.36*x,Math.max(4,Math.min(y,fromY)-arc))+" rotate("+direction*12+"deg)",offset:.42},
          {transform:at(x,y+3)+" rotate(-3deg)",offset:.89},
          {transform:at(x,y)}
        ],{duration:Math.min(990,500+Math.abs(fromX-x)*.48),easing:"cubic-bezier(.36,.1,.24,1)"});
        flight.onfinish=()=>{stop();rest();};
    }
    function dismiss(focus=false) {
        if(note.hidden) return;
        note.hidden=true;actor.setAttribute("aria-expanded","false");
        if(focus && !actor.hidden)actor.focus({preventScroll:true});
        rest();
    }
    function disappear() {
        dismiss();stop();actor.hidden=true;x=y=undefined;
    }
    function place() {
        frame=0;
        if(hidden||document.hidden||stage.matches("[data-prelaunch-veil],.stilledev-chrome-pending")||
           document.body.matches(".stilledev-policy-open,.studio-basic-mode:not(.stilledev-contact-open)")||
           $("dialog[open], #studio-links:not([hidden]), #main.active, #editor:not([hidden]), .cookie-panel:not([hidden])[aria-modal=true]")||
           innerHeight<435||innerWidth<300) return disappear();
        const next=context(),small=innerWidth<640;
        const changed=next!==scene;
        if(changed) {scene=next;index=0;dismiss();}
        if(!note.hidden) return;
        const w=small?64:Math.min(96,Math.max(64,innerWidth*.066));
        const obstacles=[...document.querySelectorAll('header,footer,.stilledev-scene-nav,.stilledev-site-footer,button:not(#stille-bug):not(#finish),input,textarea,select,a,h1,h2,p,.project-hero-tags>*,.cookie-panel,[data-home-intro],#label,#description,#composer,[data-portfolio-sound]')]
          .filter(el=>!note.contains(el)&&!el.closest("[hidden]")&&el.getClientRects().length)
          .map(el=>{
              // The title spans a whole row. Leave the space beside short project names available.
              if(labs && el.matches(".project-hero-title")) {
                  const title=document.createRange();
                  title.selectNodeContents(el);
                  return title.getBoundingClientRect();
              }
              return el.getBoundingClientRect();
          }).filter(r=>r.width>0&&r.height>0&&r.width*r.height<innerWidth*innerHeight*.72);
        const emblem=$(".stille-core")?.getBoundingClientRect();
        const sculpture=$("#finish")?.getBoundingClientRect();
        const right=innerWidth-w-12;
        const start=scene==="contact"&&emblem ? [emblem.left+emblem.width*.13-w*.5,emblem.top+emblem.height*.15-w*.52] :
            bud&&sculpture ? [scene==="quick"||scene==="build"?sculpture.left-w:sculpture.right,sculpture.top+sculpture.height*.48-w/2] :
            labs ? [scene==="labs"?innerWidth*.22:innerWidth*.75,innerHeight*.23] :
            scene==="work"?[right,innerHeight*.36]:[innerWidth*.21-w*.5,innerHeight*.32-w*.5];
        const title=labs && $(".project-hero-title")?.getBoundingClientRect();
        const besideTitle=title ? [[right,title.top]] : [];
        for(let [a,b] of [start,...besideTitle,[right,innerHeight*.23],[12,innerHeight*.2],[right,innerHeight*.53],[12,innerHeight*.63]]) {
            a=Math.min(right,Math.max(12,a)); b=Math.min(innerHeight-w-10,Math.max(b,14));
            if(obstacles.some(r=>a<r.right+4&&a+w>r.left-4&&b<r.bottom+4&&b+w>r.top-4))continue;
            if(actor.hidden||Math.abs(x-a)+Math.abs(y-b)>9)fly(a,b);
            else if(changed){stop();rest();}
            return;
        }
        disappear();
    }
    function queue(){if(!frame)frame=requestAnimationFrame(place);}
    function speak() {
        const choices=tips(), item=choices[index];
        text.textContent=item?.[0]||shots[joke%shots.length];
        if(!item) { joke++; if(continuity())save("joke",joke); }
        hint=item?.[1] && $(item[1]);
        show.hidden=!hint?.getClientRects().length;
        mute.textContent=quiet?"Unmute":"Mute";
        mute.setAttribute("aria-pressed",String(quiet));
        note.hidden=false;actor.setAttribute("aria-expanded","true");
        const r=actor.getBoundingClientRect();
        note.style.left=Math.max(12,Math.min(innerWidth-note.offsetWidth-12,r.left+r.width/2-note.offsetWidth/2))+"px";
        // Keep a tip above the project title and composer on phones.
        const title=bud && $("h1")?.getBoundingClientRect();
        const above=title && title.top-note.offsetHeight>110 ? title.top-note.offsetHeight-9 : null;
        note.style.top=(above ?? (r.bottom+note.offsetHeight+12<innerHeight?r.bottom:r.top-note.offsetHeight))+"px";
    }
    actor.title="Meet Bug · Shift + B toggles visibility";
    actor.setAttribute("aria-keyshortcuts","Shift+B");
    actor.onclick=()=>{
        if(!note.hidden) return dismiss();
        stop();draw(5);speak();
        if(asleep&&!quiet) {text.textContent="I was debugging with my eyes closed.";show.hidden=true;asleep=false;}
    };
    more.onclick=()=>{index=(index+1)%(tips().length+1);speak();};
    show.onclick=()=>{
        dismiss();if(!hint)return;
        hint.focus({preventScroll:true});
        hint.setAttribute("data-bug-highlight","");
        const target=hint;setTimeout(()=>target.removeAttribute("data-bug-highlight"),1800);
    };
    mute.onclick=()=>{
        quiet=!quiet;save("quiet",quiet);speak();show.hidden=true;
        text.textContent=quiet?"Quiet mode. I’ll sit still.":"Back on wing duty.";
    };
    hide.onclick=()=>{hidden=true;save("hidden",true);disappear();};
    exit.onclick=()=>dismiss(true);
    function closeOutside(e){if(!actor.contains(e.target)&&!note.contains(e.target))dismiss();}
    document.addEventListener("pointerdown",closeOutside,true);
    document.addEventListener("focusin",closeOutside,true);
    document.addEventListener("keydown",e=>{
        if(e.key==="Escape"&&!note.hidden){dismiss(true);e.stopPropagation();return;}
        if(e.key?.toLowerCase()==="b"&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat&&!e.target.closest("input,textarea,[contenteditable]")){
            hidden=!hidden;save("hidden",hidden);queue();
        }
    },true);
    let look=0;
    document.addEventListener("pointermove",e=>{
        if(actor.hidden||quiet||flight||reduced.matches||!note.hidden||e.pointerType!=="mouse"||e.timeStamp-look<90)return;
        look=e.timeStamp;
        const dx=e.clientX-x-actor.offsetWidth/2,dy=e.clientY-y-actor.offsetWidth/2;
        if(asleep){if(Math.hypot(dx,dy)>130)return;rest();}
        const next=Math.abs(dx)<40?0:(dx<0?1:2)+(Math.abs(dx)>200?2:0);
        if(next!==pose)draw(next);
    },{passive:true});
    const observer=new MutationObserver(queue);
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    observer.observe(stage,{attributes:true,attributeFilter:["data-prelaunch-veil","class"]});
    observer.observe(document.body,{attributes:true,subtree:true,attributeFilter:["open","data-visible","aria-expanded"]});
    for(const node of document.querySelectorAll("#main,#studio-links,#editor,#intro,.cookie-panel"))
        observer.observe(node,{attributes:true,attributeFilter:["hidden","class"]});
    for(const type of ["resize","pageshow","popstate","hashchange","route-change","stilledev-project-change","stilledev-scene-ready"])window.addEventListener(type,queue);
    document.addEventListener("visibilitychange",()=>document.hidden?disappear():queue());
    window.addEventListener("resize",()=>dismiss(),{passive:true});
    window.addEventListener("pagehide",()=>{if(x!=null&&continuity())save("side",x<innerWidth/2?"left":"right");disappear();});
    reduced.addEventListener("change",()=>{stop();rest();queue();});
    let settle;
    document.addEventListener("scroll",()=>{clearTimeout(settle);settle=setTimeout(()=>{dismiss();queue();},180);},{capture:true,passive:true});
    // Route transitions move content after the URL changes.
    let arrival;
    window.addEventListener("route-change",()=>{
        clearTimeout(arrival);arrival=setTimeout(queue,900);
    });
    document.fonts?.ready.then(queue);
    window.addEventListener("load",queue,{once:true});
    queue();
})();
