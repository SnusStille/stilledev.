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
