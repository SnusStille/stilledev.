export function estimate(minutes, frequency, share) {
  const hours = minutes * frequency / 60 * 48;
  return {hours, saved:hours * share / 100};
}
const number = n => new Intl.NumberFormat("en",{maximumFractionDigits:1}).format(n);
export function timeStudy(modal, box, dialog) {
  const options = [["Minutes per task",15,120," min"],["Tasks per week",20,200,"×"],["Share automated",60,100,"%"]];
  const ticks=Array.from({length:100},(_,i)=>'<i style="--rotation:'+i*3.6+'deg"></i>').join("");
  modal("Where does time go?",`
    <div class="study">
      <div class="dial"><div aria-hidden="true">${ticks}</div>
        <output aria-live="polite"></output><small>hours / year</small>
      </div>
      <div>${options.map(([label,value,max],i)=>`<label>${label}<b></b>
        <input type="range" min="${i===2?0:1}" max="${max}" value="${value}"></label>`).join("")}</div>
    </div>
    <p class="equivalent"></p>
    <p>Estimate based on 48 working weeks and 8-hour days. Allow for setup and ongoing checks.</p>
    <button class="pill" id="use-estimate">Add to my draft ↗</button>`);
  const root=dialog.querySelector(".study");
  const controls=[...root.querySelectorAll("input")];
  const values=()=>controls.map(x=>+x.value);
  const ticksEl=[...root.querySelectorAll("i")];
  const update=()=>{
    const [m,f,p]=values();
    const {saved,hours}=estimate(m,f,p);
    controls.forEach((c,i)=>c.previousElementSibling.textContent=c.value+options[i][3]);
    ticksEl.forEach((el,i)=>el.classList.toggle("lit",i<p));
    root.querySelector("output").textContent=number(saved);
    dialog.querySelector(".equivalent").textContent="Of "+number(hours)+" hours spent on this task, you could free up "+number(saved/8)+" working days a year.";
  };
  root.oninput=update;
  update();
  dialog.querySelector("#use-estimate").onclick=()=>{
    const [m,f,p]=values();
    const context="I spend "+m+" minutes per task, "+f+" times a week. Could I automate "+p+"% of it? Help me check that estimate.";
    box.value=(box.value.trim()+"\n"+context).trim();
    dialog.close();
    box.dispatchEvent(new Event("input",{bubbles:true}));
    box.focus();
  };
}

const signals=[["latency","First response","ms"],["time","HTML received","ms"],["bytes","HTML size","KiB"]];
export const differences=(prev,next)=>signals.map(([k,label,unit])=>{
  const divisor=k==="bytes"?1024:1;
  const from=prev[k]/divisor,to=next[k]/divisor;
  return {label,unit,from,to,change:to-from};
});
const sample=report=>({url:report.url,at:report.at,time:report.time,bytes:report.bytes,latency:report.latency,
  issues:[...new Set(report.checks.filter(c=>!c.good).map(c=>c.name))]});
const name="stilledev-scan-reference";
export function compare(root,report,again){
  const current=sample(report);
  let prev;
  try {prev=JSON.parse(sessionStorage.getItem(name))} catch {}
  const match=prev?.url===current.url && prev.at!==current.at && Array.isArray(prev.issues)
    && signals.every(([k])=>Number.isFinite(prev[k])&&prev[k]>=0);
  root.innerHTML='<div class="line"><small>Compare scans</small><button type="button" class="bookmark"></button></div><div class="signal-body"></div><p class="signal-note" role="status"></p>';
  const content=root.querySelector(".signal-body"),note=root.querySelector(".signal-note");
  if(match){
    for(const {label,unit,from,to,change} of differences(prev,current)){
      const max=Math.max(1,from,to);
      const line=document.createElement("section");
      line.innerHTML='<div>'+label+'<small>'+number(from)+' → '+number(to)+' '+unit+'</small></div><span class="bars"><i style="width:'+(100*from/max)+'%"></i><i style="width:'+(100*to/max)+'%"></i></span><b>'+(change>0?"+":"")+number(change)+' '+unit+'</b>';
      content.append(line);
    }
    const resolved=prev.issues.filter(k=>!current.issues.includes(k));
    const added=current.issues.filter(k=>!prev.issues.includes(k));
    const finding=document.createElement("p");
    finding.textContent=[resolved.length?"No longer observed · "+resolved.join(", "):"",added.length?"New observations · "+added.join(", "):""].filter(Boolean).join(" / ")||"Same types of issues observed.";
    content.append(finding);
    note.textContent="Compared with "+new Date(prev.at).toLocaleString()+". Network conditions can affect timings.";
  }else note.textContent="Keep a reference in this tab and scan the same page again to see what changed.";
  const save=root.querySelector(".bookmark");
  save.textContent=prev?"Replace reference":"Keep this scan";
  save.onclick=()=>{
    try{sessionStorage.setItem(name,JSON.stringify(current));compare(root,report,again)}
    catch{note.textContent="Tab storage unavailable. Allow session storage to compare scans."}
  };
  if(prev){
    const forget=document.createElement("button");
    forget.textContent="Clear reference";
    forget.onclick=()=>{sessionStorage.removeItem(name);compare(root,report,again)};
    root.append(forget);
    if(prev.url===current.url){
      if(prev.at===current.at){save.hidden=true;note.textContent="Reference saved in this tab. Run another scan after your changes."}
      const next=document.createElement("button");
      next.textContent="Scan again ↗";
      next.onclick=()=>again(current.url);
      root.append(next);
    }
  }
}

// Use the same live rates as the composer. Never round an over-budget
// workload down to the largest plan or imply that more credits are included.
export function planEstimate(plans, rates, replies, drafts) {
  const credits = replies * rates.chat + drafts * rates.build;
  const match = Object.keys(plans).find(name => plans[name].credits >= credits);
  return { credits, match };
}

export function bandDemo(modal, box, dialog, isolatedFrame) {
  const styles = [
    ["Eclipse", "#ffa764", "#fe4a34", "#190e20"],
    ["Glacier", "#83ffe8", "#367efc", "#030e22"],
  ];
  modal("Try a live example", `
    <div class="band-demo">
      <div class="band-options" role="group" aria-label="Colour palette">
        ${styles.map(([name, ink]) => '<button type="button" style="--ink:'+ink+'">'+name+'</button>').join("")}
      </div>
      <div class="band-preview"></div>
      <p>Preview this sample for free. Edit the prompt before you send it.</p>
      <button type="button" class="pill">Use this prompt</button>
    </div>`, true);
  const preview = dialog.querySelector(".band-preview");
  const controls = [...dialog.querySelectorAll(".band-options button")];
  const use = dialog.querySelector(".band-demo .pill");
  function paint(i) {
    const [name, ink, light, night] = styles[i];
    controls.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    const files = {
      "index.html": `<main><header>THE BUGS　® <span>2027 TOUR</span></header>
        <div class="record"></div><section><small>GOTHENBURG　/　15 JAN</small>
        <h1>Under<br>cover<span>.</span></h1>
        <a href="#shows">See tour dates</a></section></main>
        <footer id="shows"><p>15 JAN　 Göteborg</p><p>16 JAN　 Malmö</p><p>22 JAN　 Stockholm</p></footer>`,
      "style.css": `*{box-sizing:border-box}body{margin:0;background:${night};color:#fff7e9;font:700 14px Arial,sans-serif}
        main{position:relative;min-height:100svh;display:grid;align-content:space-between;padding:6%;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 86% 60%,${light}77,transparent 58%)}
        header{display:flex;justify-content:space-between;font-size:clamp(11px,2.1vmin,16px)}
        h1{font-size:min(21vw,24vh);letter-spacing:-.085em;line-height:.77;margin:.18em 0 .28em -.05em}
        span{color:${ink}}small{font:12px monospace}a{display:inline-block;padding:12px 20px;background:${ink};color:${night};border-radius:100px;text-decoration:none}
        .record{position:absolute;z-index:-1;top:8%;right:-11%;width:min(79vw,102vh);aspect-ratio:1;border-radius:50%;
          background:repeating-radial-gradient(closest-side,transparent 0 1%,#07091766 1.2% 1.5%),conic-gradient(from 25deg,${night},${light},${ink},${night} 48%,${light} 73%,${ink},${night});
          box-shadow:0 0 38px ${light}7a,inset 0 1px 5px white}
        .record:after{content:"";position:absolute;inset:34%;border-radius:50%;background:radial-gradient(${night} 6%,${ink} 7% 56%,${night} 57%)}
        footer{padding:4% 6%;font:16px monospace}footer p{padding:16px 0;border-bottom:1px solid ${ink}66}
        @media(prefers-reduced-motion:no-preference){.record{animation:spin 15s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}}`,
    };
    preview.replaceChildren(isolatedFrame(files));
    use.onclick = () => {
      const prompt = "Design a responsive tour page for The Bugs, a cover band from Gothenburg. Use a spinning vinyl record, bold type, tour dates and the "+name+" palette ("+[ink, light, night].join(", ")+").";
      if (!box.value.includes(prompt)) box.value = [box.value, prompt].filter(Boolean).join("\n");
      box.dispatchEvent(new Event("input"));
      dialog.close();
      box.focus();
    };
  }
  controls.forEach((b, i) => b.onclick = () => paint(i));
  paint(0);
}
