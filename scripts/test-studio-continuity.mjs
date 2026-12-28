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
const listeners={}, root={dataset:{},animate(){},hasAttribute:()=>false,append(){this.attached=true;},removeAttribute(){delete this.dataset.flight;}};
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

// Both the app and history may report one commit. A superseded flight must
// never cancel the current one and a loader must own the viewport alone.
sandbox.location = new URL("/ecosystem/?mode=chat",here);
listeners["route-change"]();
const stale = anim;
listeners["stilledev-project-change"]();
assert.equal(anim, stale, "one projection per committed URL");
sandbox.location = new URL("/ecosystem/?mode=build",here);
listeners["route-change"]();
assert.notEqual(anim, stale);
stale.playState = "finished";
stale.onfinish();
assert.equal(root.dataset.flight, "intelligence");
sandbox.StilledevMotion.loading();
assert(!root.attached);
sandbox.location = new URL("/oliver-stille",here);
listeners.popstate();
assert(!root.attached);
assert.equal(root.dataset.motion, "navigating");
const release = sandbox.StilledevMotion.ready();
assert.equal(root.dataset.motion, "entering");
release();
assert.equal(root.dataset.motion, "idle");
listeners.pagehide();
assert(!root.attached);
console.log("Transition replacement, deduplication and loader ownership passed.");

// Hydra defines its own Element class. Capability detection must use an
// actual DOM node, and repeated signals about the same view are idempotent.
sandbox.Element = function HydraElement() {};
sandbox.location = new URL("/",here);
sandbox.document.querySelector = () => null;
sandbox.document.body = { classList:{contains:()=>false}, append:node=>root.append(node) };
listeners["stilledev-contact-change"]({detail:true});
assert.equal(root.dataset.flight, "contact");
const opening = anim;
listeners["stilledev-contact-change"]({detail:true});
assert.equal(anim, opening);
listeners["stilledev-contact-change"]({detail:false});
assert.equal(root.dataset.flight, "home");
listeners.pagehide();
assert(!root.attached);
let projectChanged;
sandbox.AppState = { get:()=>undefined, bind:(name, fn)=>{if(name==="Work/project") projectChanged=fn;} };
listeners["stilledev-scene-ready"]();
projectChanged(null);
assert(!root.attached, "clearing an empty project before Contact cannot open a gallery flight");
