window.studioProject = {
    name:"Custom Websites",slug:"custom-websites",clientName:"Stilledev",
    description:"01  /  Powered by BudAI. Shape a website with our studio, from the first idea to a personal proposal.",
    completionDate:"2027-01-01",priority:0,tags:"Web design, Development",uiColor:"78e6db",
    video:{url:"/oliver-profile/studio/loom.mp4",thumbnail:"/oliver-profile/studio/loom.jpg"}
};
window.dispatchEvent(new Event("stilledev-studio-ready"));
document.querySelector("#selected-work nav")?.insertAdjacentHTML("afterbegin",
    '<a href="/oliver-stille/project/custom-websites"><strong>01　Custom Websites</strong><small>Powered by BudAI</small><span aria-hidden="true">↗</span></a>');
const button = document.createElement("a");
button.textContent = "Start with BudAI　↗";
button.href = "/oliver-profile/studio/brief.html";
button.hidden = true;
button.className = "studio-start";
const sheet=document.createElement("style");
sheet.textContent=`
.studio-start{position:fixed;right:5vw;bottom:max(16vh,78px);white-space:nowrap;z-index:2000;padding:15px 20px;color:#0a1c24;background:#aee9da;border-radius:32px;font:14px nbarchitekt,monospace;text-decoration:none;pointer-events:auto;transition:background .24s,box-shadow .24s}
.studio-start:hover,.studio-start:focus-visible{background:#e2fff9;box-shadow:0 0 34px #8dfde338}
.studio-start[hidden],.stilledev-contact-open .studio-start{display:none}
@media(max-width:680px){.studio-start{right:18px;top:max(14vh,88px);bottom:auto;font-size:12px;padding:13px 15px}}
`;
document.head.append(sheet);
for (const type of ["pointerdown","mousedown","touchstart","touchend","click"]) button.addEventListener(type,e=>e.stopPropagation());
document.body.append(button);
function bind() {
    if (!window.AppState?.bind) return setTimeout(bind,250);
    window.AppState.bind("Router/state",state=>{button.hidden=state!=="work/custom-websites";});
}
bind();
if (window.studioEntryPath?.replace(/\/$/,"")==="/work/custom-websites") {
    const open=()=>{
        if(window.AppState?.get("Router/state")==="work") window.AppState.set("ViewController/navigate","work/custom-websites");
    };
    if(window.StilledevContact) open();
    else window.addEventListener("stilledev-scene-ready",open,{once:true});
}
