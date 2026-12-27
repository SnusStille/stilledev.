import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

const read = file => readFileSync(file, "utf8");
const catalogue = read("oliver-portfolio/src/content/projects/index.ts");
const ids = JSON.parse(catalogue.match(/projectIds = (\[.*\]) as const/)[1]);
const number = id => String(ids.indexOf(id)+1).padStart(2,"0");
const basic = read("oliver-stille.html");
const client = read("ecosystem/client/app.js");
const app = read("ecosystem/client/index.html");
for (const menu of [app, basic, read("oliver-portfolio/src/components/Header.vue")]) {
  const projects = [...menu.matchAll(/data-project="(\d\d)" (?:data-go|href)="([^"]+)"/g)];
  const map = {chat:"budai",custom:"custom-websites",quick:"quick-fixes"};
  assert.deepEqual(projects.map(([,index,url])=>{
    const key = url.split(/mode=|\//).at(-1);
    const id = map[key] || key;
    assert.equal(index,number(id));
    return id;
  }),ids);
}
for (const [file,id] of [["brief","custom-websites"],["quick-fixes","quick-fixes"]]) {
  const html = read("oliver-portfolio/public/studio/"+file+".html");
  const tags = [...html.matchAll(/Project (\d\d)|(\d\d)　\//g)];
  assert(tags.length >= 3);
  assert(tags.every(([,a,b]) => (a || b)===number(id)));
}
for(const [mode,id] of Object.entries({chat:"budai",build:"budai",custom:"custom-websites",quick:"quick-fixes",automate:"budai",scan:"budai"}))
  assert(client.includes(mode+': [\n    "'+number(id)+'　/　'));
assert.equal([...app.matchAll(/data-(?:do|go)="build"/g)].length,1);
for (const file of ["dist/index.html","dist/oliver-profile/index.html","dist/oliver-stille.html",
  "dist/ecosystem/index.html","dist/_legal/read/en/overview.html","dist/oliver-profile/studio/brief.html",
  "dist/oliver-profile/studio/quick-fixes.html"]) {
  const head = read(file).split("</head>")[0];
  const scripts = head.match(/<script[^>]*stilledev-page-transition\.js[^>]*>/g);
  assert.equal(scripts?.length,1,file);
  assert(!/defer|async/.test(scripts[0]),file);
}

// A slow frame must never replay the effect over the destination.
const listeners={}, root={dataset:{},hasAttribute:()=>false,append(){this.attached=true;},removeAttribute(){delete this.dataset.flight;}};
let anim,raf;
const noop=()=>{};
const context=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(target,key)=>target[key]||noop});
const canvas={setAttribute:noop,getContext:()=>context,remove(){root.attached=false;},getAnimations:()=>[],
  animate(keys,opts){anim={keys,opts,currentTime:0};return anim;}};
const here="https://studio.example/legal/read";
const sandbox={location:new URL(here),URL, navigator:{}, matchMedia:()=>({matches:false,addEventListener:noop}),
  document:{documentElement:root,createElement:()=>canvas,readyState:"loading",referrer:"https://studio.example/oliver-stille",addEventListener:noop},
  performance:{now:()=>1,getEntriesByType:()=>[{type:"navigate"}]}, innerWidth:1200,innerHeight:800,devicePixelRatio:1,
  Element:{prototype:{animate:noop}}, requestAnimationFrame:cb=>{raf=cb;return 1;},cancelAnimationFrame:noop,
  clearTimeout:noop,setTimeout:noop, addEventListener:(k,cb)=>listeners[k]=cb};
sandbox.window=sandbox;
runInNewContext(read("assets/js/stilledev-page-transition.js"),sandbox);
assert.equal(root.dataset.flight,"legal");
assert.equal(anim.keys[0].opacity,1);
assert(anim.keys.every((key,i)=>!i || key.opacity<=anim.keys[i-1].opacity));
raf(1200);
assert(root.attached,"a stalled first paint must not end the animation before its clock starts");
anim.playState="finished";
anim.onfinish();
assert(!root.attached);
listeners.pageshow({persisted:true});
assert(!root.attached);
console.log("Studio continuity passed · project numbering, navigation, first paint, fade and history restoration");
