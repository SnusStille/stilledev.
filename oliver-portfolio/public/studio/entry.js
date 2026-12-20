window.studioProject = {
    name:"Custom Development",slug:"custom-websites",clientName:"Stilledev",
    description:"02  /  Plan a game, an app, a website or a custom integration with Oliver.",
    completionDate:"2027-01-15",priority:1,tags:"Software, Games, Development",uiColor:"78e6db",
    video:{url:"/oliver-profile/studio/loom.mp4",thumbnail:"/oliver-profile/studio/loom.jpg"}
};
window.quickFixProject = {
    name:"Quick Fixes",slug:"quick-fixes",clientName:"Stilledev",
    description:"03  /  Powered by BudAI. Get help with a domain, email or your computer. Set a budget and ask Oliver for a quote.",
    completionDate:"2027-01-15",priority:2,tags:"IT support, Domains",uiColor:"85e7fc",
    video:{url:"/oliver-profile/studio/pulse.mp4",thumbnail:"/oliver-profile/studio/pulse.jpg"}
};
// The scene prepends each item, so register them in reverse reading order.
window.ecosystemProjects = [{
    name:"Launch Check",slug:"launch-check",clientName:"Stilledev",priority:3,
    description:"04  /  Six checks and a launch calendar for a website, store or app.",
    completionDate:"2027-01-15",tags:"Launch, Planning",uiColor:"a2eddb",
    video:{url:"/oliver-profile/studio/launch.mp4",thumbnail:"/oliver-profile/studio/launch.jpg"}
}, window.quickFixProject, window.studioProject, {
    name:"BudAI",slug:"budai",mode:"chat",clientName:"Stilledev",priority:0,
    description:"01  /  Build a site, explore an automation or scan a page with BudAI.",
    completionDate:"2027-01-15",tags:"AI, Development",uiColor:"9ce7da",
    video:{url:"/oliver-profile/studio/budai.mp4",thumbnail:"/oliver-profile/studio/budai.jpg"}
}];
window.dispatchEvent(new Event("stilledev-studio-ready"));
const button = document.createElement("a");
button.textContent = "Start with BudAI　";
button.insertAdjacentHTML("beforeend", '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 13L13 3M4 3H13V12"/></svg>');
button.href = "/oliver-profile/studio/brief.html";
button.hidden = true;
button.className = "studio-start";
const sheet=document.createElement("style");
sheet.textContent=`
.studio-start{display:inline-flex;align-items:center;gap:10px;position:fixed;right:5vw;bottom:max(16vh,78px);white-space:nowrap;z-index:2000;padding:15px 20px;color:#0a1c24;background:#aee9da;border-radius:32px;font:14px nbarchitekt,monospace;text-decoration:none;pointer-events:auto;transition:background .24s,box-shadow .24s}
.studio-start:hover,.studio-start:focus-visible{background:#e2fff9;box-shadow:0 0 34px #8dfde338}
.studio-start[hidden],.stilledev-contact-open .studio-start{display:none}
@media(max-width:680px){.studio-start{right:18px;top:max(20vh,124px);bottom:auto;font-size:12px;padding:13px 15px}}
`;
document.head.append(sheet);
for (const type of ["pointerdown","mousedown","touchstart","touchend","click"]) button.addEventListener(type,e=>e.stopPropagation());
document.body.append(button);
function bind() {
    if (!window.AppState?.bind) return setTimeout(bind,250);
    // Route updates can trail the scene while the camera is transitioning.
    // Always show the action belonging to the currently open project.
    function showProject(data) {
        const product = window.ecosystemProjects.find(v => v.slug === data?.perma);
        button.hidden = !product;
        if (!product) return;
        if (product.slug === "launch-check") {
            button.firstChild.nodeValue = "Plan launch　";
            button.href = "/oliver-stille/project/launch-check";
            return;
        }
        button.firstChild.nodeValue = product.mode ? "Open BudAI　" : "Start with BudAI　";
        button.href = product.mode ? "/ecosystem/?mode=" + product.mode
            : "/oliver-profile/studio/" + (product === window.quickFixProject ? "quick-fixes" : "brief") + ".html";
    }
    window.AppState.bind("Work/project", showProject);
    showProject(window.AppState.get("Work/project"));
}
bind();
