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
const topics = fix ? {problem:"Issue",device:"Device or service",timing:"When",budget:"Budget"} : {idea:"Your idea",design:"Design",features:"Features",integrations:"Integrations",technical:"Technology",budget:"Budget",timing:"Delivery"};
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
    remoteStarter = `I am based in ${place}${kilometres ? `, about ${Math.round(kilometres).toLocaleString("en-US")} km from Gothenburg` : ""}.${clock} I would like to plan a remote website project.`;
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
    historyBox.scrollTop=historyBox.scrollHeight;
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
    showPrice($("#quote"),q);
    line($("#quote"),"small",["Website",...q.scope.map(k=>options[k]||k)].join(" + "));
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
    choices.forEach(item=>{item.checked=false;});
    planner?.close();
    $("#projection")?.replaceChildren();
    $("#composer").reset();
    $("#spec").replaceChildren();
    $("#quote").textContent="";
    review(false);
    render();
}
$("#review").onclick=()=>review(true);
$("#back").onclick=()=>review(false);
$("#discard").onclick=()=>{if(confirm("Delete this conversation and draft?")) request("discard");};
$("#ideas").onclick=e=>{if(e.target.matches("button")){input.value=e.target.dataset.start || (starter && input.value.startsWith(starter) ? starter+" " : "")+e.target.textContent+" for ";input.focus();}};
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
// Local planning is separate from the server-validated quote and never sends
// an event, message or estimate to the API. Only the editable draft is changed.
const options={cms:"a content editor (CMS)",commerce:"an online store",accounts:"customer accounts",
    integration:"an external integration",spatial:"an interactive 3D scene"};
const planner=$("#planner");
const choices=Array.from(planner?.querySelectorAll("input") || []);
const selected=()=>choices.filter(item=>item.checked).map(item=>item.value);
const kr=n=>n.toLocaleString("sv-SE");
function showPrice(target,q) {
    target.replaceChildren();
    line(target,"b",kr(q.min)+"–"+kr(q.max)+" SEK");
    line(target,"span",q.daysMin+"–"+q.daysMax+" working days");
}
let calculator;
function project() {
    if(calculator) showPrice($("#projection"),calculator(selected()));
}
if(planner) {
$("#explore").onclick=async()=>{
    planner.showModal();
    $("#plan-feedback").textContent="";
    $("#use-plan").disabled=true;
    try{
        calculator=(await import("./pricing.js?v=1")).estimate;
        project();
        $("#use-plan").disabled=false;
    } catch { $("#plan-feedback").textContent="Preview unavailable. Ask BudAI for an estimate in the chat."; }
};
$("#close-plan").onclick=()=>planner.close();
planner.onchange=project;
$("#use-plan").onclick=()=>{
    if(busy) return;
    const features=selected().map(k=>options[k]);
    const sentence=features.length?"I’d like to include "+new Intl.ListFormat("en").format(features)+".":"I’d like a custom website.";
    const prefix=input.value.trim();
    const draft=[prefix,prefix.includes(sentence)?"":sentence].filter(Boolean).join(" ");
    if(draft.length>input.maxLength){
        $("#plan-feedback").textContent="Shorten your draft first. Your text is unchanged.";
        return;
    }
    input.value=draft;
    planner.close();
    input.focus();
    input.setSelectionRange(draft.length,draft.length);
};
}
request("resume");
$("#privacy").onclick=()=>$("dialog").showModal();
$("dialog button").onclick=()=>$("dialog").close();
