// The editor and its download share one source. Only text is editable. The
// preview uses the same isolated, script-free frame as generated BudAI sites.
const themes = [
  {
    label: "Orbit", brand: "Phase Shift", title: "Sound in motion.",
    intro: "An independent sound studio for film, games and installations in Gothenburg.",
    action: "Explore the studio", color: 0, serif: false,
    art: "A luminous ribbed sphere with two fine tilted rings against a starry night sky",
    sections: [
      ["Film", "Original textures and sound design, from the first edit to the final mix."],
      ["Games", "Reactive environments shaped by player movement and the time of day."],
      ["Spaces", "Site-specific audio for exhibitions, galleries and live events."],
    ],
  },
  {
    label: "Dune", brand: "Studio Silt", title: "Objects for slow mornings.",
    intro: "Small batches of hand-thrown ceramics. Each piece carries a trace of the maker.",
    action: "View the collection", color: 1, serif: true,
    art: "A matte, fluted ceramic vase on a stone plinth with an arched paper backdrop",
    sections: [
      ["Table", "Low bowls, everyday plates and small cups finished in a satin glaze."],
      ["Vessels", "Single stems and branching bouquets each have a place in this series."],
      ["Care", "Wash gently with warm water. Dry the unglazed foot before storing."],
    ],
  },
  {
    label: "Summit", brand: "Fjäll Club", title: "On higher ground.",
    intro: "A field guide to long days on the trail, quiet lakes and nights under the stars.",
    action: "Find a route", color: 2, serif: false,
    art: "An illustrated mountain landscape with overlapping ridges and a low setting sun",
    sections: [
      ["The shoreline", "An easy lakeside walk. Follow the water through the birch trees."],
      ["The pass", "A longer hike across open ground, best in clear weather."],
      ["The ridge", "A steep final climb. Allow time to return before the light fades."],
    ],
  },
];
const palettes = [
  ["Mint","#83fbd9","#163c5d"], ["Clay","#ed9165","#773f2e"],
  ["Gold","#ffd368","#783a26"], ["Iris","#c1a8ff","#37316d"], ["Ice","#89d5ff","#113764"],
];
const textKeys = ["brand","title","intro","action"];
const escape = text => text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");

export function starter(index=0) {
  const { brand,title,intro,action,color,serif } = themes[index];
  return { index,brand,title,intro,action,color,serif };
}
function resolve(draft) {
  const item = {...draft};
  for (const key of textKeys) item[key] = draft[key].trim() || themes[draft.index][key];
  return item;
}

const artStyles = [
  `
body{background:radial-gradient(ellipse at 85% 40%,var(--shade),transparent 54%),#080b19}
.art{border-radius:50%;background:radial-gradient(ellipse,var(--accent),transparent 69%)}
.art i{position:absolute;inset:15%;border-radius:50%;transform:rotate(32deg);
 background:repeating-radial-gradient(ellipse 142% 53% at 50% 0%,transparent 0 2%,#07091580 2.45%,#ffffff73 2.7%,transparent 3.2%),
 radial-gradient(circle at 34% 18%,white,var(--accent) 15%,var(--shade) 45%,#070b1a 72%,var(--accent) 91%);
 box-shadow:inset 4px 8px 19px #fff9,inset -3px -6px 21px var(--accent),0 0 45px #06183c88}
.art:before,.art:after{content:"";position:absolute;inset:34% 0;border-radius:50%;transform:rotate(-32deg);border:2px solid #e1fbff;box-shadow:0 2px var(--accent),0 7px 14px -10px white}
.art:after{border-top-color:transparent;clip-path:inset(48% 0 -12%);filter:drop-shadow(0 1px 5px var(--accent))}
.hero:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(#fff8 .75px,transparent 1px) 0 0/71px 93px,radial-gradient(#fff6 .6px,transparent 1px) 10px 19px/107px 73px}
@media(prefers-reduced-motion:no-preference){.art i{animation:drift 9s ease-in-out infinite alternate}@keyframes drift{to{transform:rotate(74deg)}}}`,
  `
body{color:#292017;background:#f6f1e7}
.art{overflow:hidden;border-radius:52% 52% 3px 3px;background:linear-gradient(130deg,#ffffff55,transparent 56%,#311d1c44),var(--accent)}
.art:before{content:"";position:absolute;inset:79% -10% -15%;border-radius:50%;background:linear-gradient(#f5ebd6 0 35%,#d1b798 36% 100%)}
.art:after{content:"";position:absolute;left:30%;top:81%;width:61%;height:8%;border-radius:50%;background:#341e1c66;filter:blur(7px)}
.art i,.art i:before{position:absolute;z-index:1;background:repeating-linear-gradient(90deg,transparent 0 3%,#4c241926 3.5%,#fff3 4.5%),linear-gradient(91deg,var(--shade),var(--accent) 9%,#fff9e6 34%,var(--accent) 68%,var(--shade))}
.art i{inset:36% 25% 14%;border-radius:50% 50% 28% 28%/45% 45% 55% 55%;box-shadow:inset 0 -18px 24px #391f1959}
.art i:before{content:"";top:-44%;height:54%;left:28%;width:44%;border-radius:7% 7% 22% 22%;border-top:5px solid var(--shade)}
.art i:after{content:"";position:absolute;inset:59% 5% 7%;border-radius:50%;background:radial-gradient(ellipse,#39180940,transparent 68%)}
.go{background:#292017;color:white}
`,
  `
body{background:#101622;color:#fff4db}
.hero{isolation:isolate;min-height:100svh}
.hero .art{position:absolute;z-index:-1;inset:0;width:100%;height:100%;overflow:hidden;background:linear-gradient(90deg,#0e1321cf,transparent 75%),linear-gradient(#162439 0%,var(--shade) 30%,var(--accent) 74%)}
.art i{position:absolute;right:9%;top:19%;width:min(33vw,47vh);aspect-ratio:1;border-radius:50%;background:#fff4c9;box-shadow:0 0 74px var(--accent)}
.art:before,.art:after{content:"";position:absolute;z-index:1;inset:0;background:#111b2cd9;
 clip-path:polygon(0 70%,13% 64%,22% 67%,37% 56%,41% 58%,55% 50%,58% 53%,71% 34%,75% 39%,78% 37%,87% 51%,100% 42%,100% 100%,0 100%)}
.art:after{background:linear-gradient(170deg,var(--shade),#0b1422 88%);clip-path:polygon(0 69%,16% 73%,39% 85%,58% 66%,62% 69%,74% 58%,78% 59%,100% 42%,100% 100%,0 100%)}
.hero h1{text-transform:uppercase;max-width:9ch}
.hero section{width:63%;text-shadow:0 2px 20px #0006}
@media(max-width:620px){.hero .art i{top:12%;width:36vw}.hero section{margin-top:32vh;width:100%}}
`,
];

export function siteFiles(draft) {
  const item=resolve(draft), theme=themes[item.index];
  const [,accent,shade]=palettes[item.color];
  const html=`<main id="top">
  <header><strong>${escape(item.brand)}</strong><a href="#more">Explore ↓</a></header>
  <div class="hero">
    <section><h1>${escape(item.title)}</h1><p>${escape(item.intro)}</p>
    <a class="go" href="#more">${escape(item.action)} ↓</a></section>
    <div class="art"><i></i></div>
  </div>
  <aside id="more">${theme.sections.map(([title,text],i)=>`
    <article><small>0${i+1}</small><h2>${title}</h2><p>${text}</p></article>`).join("")}
  </aside>
  <footer><span>${escape(item.brand)}</span><a href="#top">Back to top ↑</a></footer>
</main>`;
  const css=`:root{--accent:${accent};--shade:${shade}}
*{box-sizing:border-box}
body{margin:0;color:#f5fbff;font:16px/1.5 Arial,sans-serif;overflow-wrap:anywhere}
header,footer{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:24px 6%;font-size:clamp(14px,1.8vw,22px)}
header{position:absolute;inset:0 0 auto;z-index:2}
header a,footer a{flex:none;font-size:15px}
a{color:inherit;text-decoration:none}
a:hover{text-decoration:underline}
.hero{display:flex;align-items:center;justify-content:space-between;position:relative;padding:110px 6% 65px;min-height:100svh}
section{width:51%}
.art{position:relative;width:45%;aspect-ratio:1}
h1,h2{font-family:${item.serif?"Georgia,serif":"Arial,sans-serif"};font-weight:${item.serif?400:700}}
h1{font-size:clamp(42px,${item.title.length>34?5.9:8.1}vw,136px);letter-spacing:-.068em;line-height:.98;margin:0;text-wrap:balance}
p{font-size:clamp(16px,1.7vw,23px);max-width:38ch;line-height:1.55}
.go{display:inline-block;margin-top:12px;background:var(--accent);color:#101624;text-shadow:none;font-weight:bold;padding:14px 22px;border-radius:32px}
aside{display:grid;grid-template-columns:repeat(3,1fr);gap:30px;padding:7% 6%;border-block:1px solid}
h2{font-size:clamp(26px,3vw,54px);line-height:1.1;margin:.6em 0;letter-spacing:-.05em}
article p{font-size:clamp(16px,1.45vw,20px)}
@media(max-width:620px){.hero{flex-direction:column-reverse;justify-content:center;gap:25px;padding:84px 6% 44px}.art{width:min(73vw,34vh)}section{width:100%}h1{font-size:${item.title.length>34?10:13}vw}aside{grid-template-columns:1fr}}
${artStyles[item.index]}`;
  return {"index.html":html, "style.css":css};
}
export function exportFiles(draft) {
  const files=siteFiles(draft);
  files["index.html"]='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>'+
    escape(resolve(draft).brand)+'</title><link rel="stylesheet" href="style.css"></head>\n<body>\n'+files["index.html"]+'\n</body></html>';
  return files;
}
export function designPrompt(draft) {
  const item=resolve(draft);
  return `Build a responsive landing page for ${item.brand}. Headline: "${item.title}". Intro: "${item.intro}". Button: "${item.action}". Use ${item.serif?"editorial serif":"bold sans-serif"} headings, ${palettes[item.color].slice(1).join(" and ")} and this artwork: ${themes[item.index].art}. Add sections for ${themes[item.index].sections.map(s=>s[0]).join(", ")} and a back-to-top link.`;
}

// Keep edits for this tab's current visit. Reopening or switching layouts
// never overwrites a design that someone was working on.
export function createPlayground({modal,dialog,isolatedFrame,downloadZip,prepare}) {
  const designs=themes.map((_,i)=>starter(i));
  let index=0,phone=false;
  return function openPlayground(){
    modal("Playground",`
      <div class="sandbox-studio">
        <div class="stage-preview">
          <div class="stage-head">
            <small><i></i>Live preview</small>
            <div role="group" aria-label="Screen size"><button data-width="desktop">Desktop</button><button data-width="phone">Phone</button></div>
          </div>
          <div class="draft-screen"></div>
        </div>
        <div class="stage-tools">
          <div class="draft-kits" role="group" aria-label="Page design">
            ${themes.map((t,i)=>'<button data-kit="'+i+'"><i></i>'+t.label+'</button>').join("")}
          </div>
          <div class="draft-palette" role="group" aria-label="Accent colour">
            ${palettes.map(([name,color],i)=>'<button style="--tone:'+color+'" title="'+name+'" aria-label="'+name+'" data-swatch="'+i+'"></button>').join("")}
            <button type="button" class="draft-font"></button>
          </div>
          <div class="draft-copy">
            <label>Name<input name="brand" maxlength="32"></label>
            <label>Headline<input name="title" maxlength="72"></label>
            <label>Introduction<textarea name="intro" maxlength="200" rows="2"></textarea></label>
            <label>Button<input name="action" maxlength="28"></label>
          </div>
          <div class="draft-actions">
            <button class="draft-download">Download ZIP ↓</button><button class="draft-continue">Use in Build →</button>
          </div>
          <p>Preview and export for free. Build prepares a prompt for you to review before sending.</p>
        </div>
      </div>`,true);
    const root=dialog.querySelector(".sandbox-studio");
    const find=key=>root.querySelector(key);
    const screen=find(".draft-screen");
    let frame, timer;
    function resize(){
      if(!frame || !screen.clientWidth) return;
      const width=phone ? 390 : 1120, height=phone ? 800 : 690;
      const inset=phone ? 20 : 0;
      const scale=Math.min(1,(screen.clientWidth-inset)/width,(screen.clientHeight-inset)/height);
      frame.style.width=width+"px";
      frame.style.height=height+"px";
      frame.style.transform="translate(-50%,-50%) scale("+scale+")";
    }
    const observer=new ResizeObserver(resize);
    observer.observe(screen);
    dialog.addEventListener("close",()=>{clearTimeout(timer);observer.disconnect();},{once:true});
    function render() {
      if(!root.isConnected) return;
      clearTimeout(timer);
      const draft=designs[index];
      frame=isolatedFrame(siteFiles(draft));
      frame.title="Playground · "+themes[index].label;
      screen.replaceChildren(frame);
      root.querySelectorAll("[data-swatch]").forEach(b=>b.setAttribute("aria-pressed", Number(b.dataset.swatch)===draft.color));
      root.querySelectorAll("[data-kit]").forEach(b=>b.setAttribute("aria-pressed", Number(b.dataset.kit)===index));
      root.querySelectorAll("[data-width]").forEach(b=>b.setAttribute("aria-pressed", (b.dataset.width==="phone")===phone));
      resize();
      find(".draft-font").textContent=draft.serif ? "Aa · Serif" : "Aa · Sans";
      find(".draft-font").setAttribute("aria-label",draft.serif?"Change headings to sans-serif":"Change headings to serif");
    }
    function load(){
      clearTimeout(timer);
      for(const field of textKeys) {
        const input=find('[name="'+field+'"]');
        input.value=designs[index][field];
        input.placeholder=themes[index][field];
        input.oninput=()=>{
          designs[index][field]=input.value;
          clearTimeout(timer);
          timer=setTimeout(render,135);
        };
      }
      render();
    }
    root.onclick=e=>{
      const button=e.target.closest("button");
      if(!button) return;
      const {kit,swatch,width}=button.dataset;
      if(kit!==undefined) { index=Number(kit);load();return; }
      if(swatch!==undefined) designs[index].color=Number(swatch);
      else if(width) phone=width==="phone";
      else if(button.matches(".draft-font")) designs[index].serif=!designs[index].serif;
      else if(button.matches(".draft-download")) return downloadZip(exportFiles(designs[index]),themes[index].label);
      else if(button.matches(".draft-continue")) return prepare(designPrompt(designs[index]));
      render();
    };
    load();
  };
}
