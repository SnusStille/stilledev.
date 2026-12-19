const $ = s=>document.querySelector(s);
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const video=$("video"), motion=$("#motion");
const motionIcons={"pause":"<svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" fill=\"currentColor\" aria-hidden=\"true\"><rect x=\"4\" y=\"3\" width=\"2.5\" height=\"10\" rx=\".5\"/><rect x=\"9.5\" y=\"3\" width=\"2.5\" height=\"10\" rx=\".5\"/></svg>","play":"<svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M5 3.5L13 8L5 12.5Z\"/></svg>"};
function play(active) {
    if(active) video.play().catch(()=>play(false));
    else video.pause();
    $("aside").classList.toggle("paused",!active);
    motion.innerHTML=active?motionIcons.pause:motionIcons.play;
    motion.setAttribute("aria-label",active?"Pause artwork":"Play artwork");
}
play(!reduced.matches && !navigator.connection?.saveData);
motion.onclick=()=>play(video.paused);
$("aside").onpointermove=e=>{
    if(!reduced.matches && innerWidth>800) $(".art").style.transform="translate("+(e.clientX/innerWidth-.22)*10+"%,"+(-9+(e.clientY/innerHeight-.5)*6)+"%)";
};
$("aside").onpointerleave=()=>{$(".art").style.removeProperty("transform");};
const fix = document.body.dataset.service === "quick-fixes";
const topics = fix ? {problem:"Issue",device:"Device or service",timing:"When",budget:"Budget"} : {idea:"Project idea",experience:"Experience or design",features:"Features",integrations:"Integrations",platform:"Platforms or technology",budget:"Budget",timing:"Timing"};
function progress() {
    $("#scope").hidden=!state.revision;
    const track=$(".track");
    track.replaceChildren();
    if (!state.revision) {$("#next").textContent="";return;}
    const missing=[];
    for (const [k,name] of Object.entries(topics)) {
        const filled=Boolean(state.specification?.[k]);
        const segment=document.createElement("i");
        segment.classList.toggle("filled",filled);
        track.append(segment);
        if(!filled) missing.push(name);
    }
    $("#next").textContent=missing.length?"Still to cover　/　"+missing.join(" · "):
        fix?"Your request is ready":"Your project outline is complete";
}
let state={revision:0,transcript:[]},busy=false;
const input=$("#message"),historyBox=$("#history");
// Only preset IDs and explicitly chosen globe details cross the route, in the
// fragment (which is not sent in the HTTP request). Nothing is submitted until
// the visitor edits and sends the suggestion themselves.
const route = new URLSearchParams(location.hash.slice(1));
const style = route.get("style");
const styleStarter = new Map([
    ["folio","I like an editorial style with warm paper tones, serif type and space for photography."],
    ["signal","I like an immersive style with dark glass, light effects and subtle motion."],
    ["graphic","I like strong typography, bold colour and a graphic product grid."],
]).get(style);
const place = (route.get("place") || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0,90);
const kilometres = Number(route.get("km"));
const rawHours = route.get("hours"), hourDifference = rawHours === null ? null : Number(rawHours);
let remoteStarter = "";
if (place && route.get("from") && Number.isFinite(kilometres) && kilometres >= 0 && kilometres <= 21000) {
    let clock = "";
    if (hourDifference !== null && Number.isFinite(hourDifference) && Math.abs(hourDifference) <= 26) {
        const absolute = Math.abs(hourDifference), whole = Math.floor(absolute), minutes = Math.round((absolute-whole)*60);
        const span = [whole ? whole+" h" : "", minutes ? minutes+" min" : ""].filter(Boolean).join(" ");
        clock = hourDifference === 0 ? " We are in the same time zone as Sweden." : ` We are ${span} ${hourDifference > 0 ? "ahead of" : "behind"} Swedish time.`;
    }
    remoteStarter = `I am based in ${place}${kilometres ? `, about ${Math.round(kilometres).toLocaleString("en-US")} km from Gothenburg` : ""}.${clock} I would like to plan a remote custom development project.`;
}
const starter = [styleStarter,remoteStarter].filter(Boolean).join(" ") || undefined;
if (location.hash) window.history.replaceState(null, "", location.pathname);
$("#print").onclick=()=>window.print();
function line(parent,tag,value,cls="") {
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=value;
    parent.append(node);
}
function render() {
    progress();
    if(fix) {
        const profile=state.specification;
        $("#limit").hidden=!(profile?.problem && profile.device && profile.timing && !profile.budget);
    }
    $("#intro").hidden=!!state.revision;
    const outline=$("#outline"), list=$("#outline dl");
    list.replaceChildren();
    for(const [key,label] of Object.entries(topics)){
        if(!state.specification?.[key]) continue;
        line(list,"dt",label);
        line(list,"dd",state.specification[key]);
    }
    outline.hidden=!list.childElementCount;
    if(outline.hidden) outline.open=false;
    $("#discard").hidden=!state.revision;
    $("#review").hidden=!state.estimate;
    $("#messages").replaceChildren();
    for(const m of state.transcript) line($("#messages"),"p",m.content,m.role);
    historyBox.scrollTop=state.revision ? historyBox.scrollHeight : 0;
    $("#step").textContent=state.estimate?"Ready to review":state.revision?
        Object.values(state.specification).filter(Boolean).length+" / "+Object.keys(topics).length+" details":"Studio assistant";
}
function review(active) {
    $("#summary").hidden=!active;
    $("#chat").hidden=active;
    if(!active) {historyBox.scrollTop=historyBox.scrollHeight;return;}
    $("#spec").replaceChildren();
    for(const [k,v] of Object.entries(state.specification)){
        line($("#spec"),"dt",topics[k]||k);
        line($("#spec"),"dd",v);
    }
    const q=state.estimate;
    if(fix) {
        $("#quote").replaceChildren();
        line($("#quote"),"b","Personal quote");
        line($("#quote"),"span","No charge for sending this request");
        $("#summary").scrollTop=0;
        return;
    }
    $("#quote").replaceChildren();
    line($("#quote"),"b","Personal proposal after review");
    line($("#quote"),"span","No price or delivery date is generated automatically.");
    line($("#quote"),"small","Custom development · Stilledev reviews every request");
    $("#summary").scrollTop=0;
}
async function request(action,data={}) {
    if(busy) return;
    busy=true;
    $("#chat").setAttribute("aria-busy","true");
    $("#notice").textContent=action==="message"?"BudAI is shaping your brief…":"";
    const controls=document.querySelectorAll("form button, input, textarea, #discard, #review, #back, #ideas button, #limit button");
    controls.forEach(n=>n.disabled=true);
    if(action==="message"){
        $("#outline").open=false;
        line($("#messages"),"p",data.message,"user");
        $("#intro").hidden=true;
        historyBox.scrollTop=historyBox.scrollHeight;
        input.value="";
    }
    try {
        const res=await fetch("/api/conversation?studio=1",{
            method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({action,service:fix?"quick-fixes":"custom-websites",revision:state.revision,...data}),signal:AbortSignal.timeout(55000)
        });
        if(!res.ok) throw res.status;
        const result=await res.json();
        $("#notice").textContent="";
        if(result.submitted){
            clear();
            $("#chat").hidden=true;
            $("#receipt").hidden=false;
            $("#step").textContent="Submitted";
        } else {
            if(!Array.isArray(result.transcript)) throw 503;
            state=result;
            if(action==="resume" && !state.revision && !fix && starter && !input.value) input.value=starter+" My project is ";
            if(action==="discard") clear();
            render();
        }
    } catch(code) {
        if(action==="message") {input.value=data.message;render();}
        $("#notice").textContent=code===429?"Message limit reached. Try later.":code===409?"Draft changed or expired. Reload to continue.":code===400?"Check the details or start a new draft after 30 turns.":action==="submit"?"Could not confirm receipt. Check with info@stilledev.se before retrying.":"Studio unavailable. Try again or email info@stilledev.se.";
    } finally {
        controls.forEach(n=>n.disabled=false);
        $("#chat").setAttribute("aria-busy","false");
        busy=false;
    }
}
function clear(){
    state={revision:0,transcript:[]};
    $("#contact").reset();
    $("#composer").reset();
    $("#spec").replaceChildren();
    $("#quote").textContent="";
    review(false);
    render();
}
$("#review").onclick=()=>review(true);
$("#back").onclick=()=>review(false);
$("#discard").onclick=()=>{if(confirm("Delete this conversation and draft?")) request("discard");};
const directions=[
    ["What should a visitor do first?", "I need a website where visitors can ", "webbhotell.php"],
    ["Who uses it and on which devices?", "I need an app for ", "vps.php"],
    ["What can players do in the first minute?", "The core loop of my game is ", "spelservrar.php"],
    ["Is this a new experience or a Luau feature for one you own?", "My Roblox experience needs "],
    ["Which server framework and player roles are involved?", "I need a FiveM resource for ", "spelservrar.php"],
    ["Which platform, input and expected output?", "I want a script that takes "],
    ["What should trigger it and when should a person review it?", "I want to automate ", "vps.php"],
    ["Which systems should exchange data and in what direction?", "I need to connect ", "vps.php"],
];
let suggested="";
$("#ideas").onclick=e=>{
    const button=e.target.closest("button");if(!button)return;
    const buttons=[...$("#ideas").querySelectorAll("button")];
    if(fix){input.value=button.dataset.start||button.textContent+" for ";input.focus();return;}
    const [question,start,link]=directions[buttons.indexOf(button)];
    buttons.forEach(el=>el.setAttribute("aria-pressed",String(el===button)));
    $("#direction").hidden=false;$("#first-question").textContent=question;
    $("#infra").hidden=!link;
    if(link)$("#infra a").href="https://hosthuset.se/"+link;
    if(!input.value.trim()||input.value===suggested||input.value===starter+" My project is "){
        suggested=(starter?starter+" ":"")+start;input.value=suggested;
    }
    input.placeholder=question;
    historyBox.scrollTop=historyBox.scrollHeight;
    input.focus({preventScroll:true});
};
if(fix) $("#limit").onclick=e=>{
    if(!e.target.matches("button"))return;
    input.value=e.target.value;
    input.focus();
};
input.onkeydown=e=>{
    if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&matchMedia("(pointer:fine)").matches){
        e.preventDefault();$("#composer").requestSubmit();
    }
};
$("#composer").onsubmit=e=>{
    e.preventDefault();
    if(input.value.trim()) request("message",{message:input.value,notice:true});
};
$("#contact").onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    request("submit",{name:data.get("name"),email:data.get("email"),confirm:true});
};
window.addEventListener("pagehide",clear);
window.addEventListener("pageshow",e=>{if(e.persisted) location.reload();});

request("resume");
$("#privacy").onclick=()=>$("dialog").showModal();
$("dialog button").onclick=()=>$("dialog").close();
