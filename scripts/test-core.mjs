import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import vm from "node:vm";

const read = p => readFileSync(new URL("../"+p,import.meta.url),"utf8");
const js = read("assets/js/stilledev-core.js");
assert.doesNotMatch(js, /getContext\("webgl|pointerdown.*canvas|preventDefault\(/);
assert.ok(statSync("assets/meta/stille-core.webp").size < 100000);
for (const file of ["index.html","oliver-portfolio/index.html","ecosystem/client/index.html"]) {
  const page=read(file);
  assert.doesNotMatch(page,/stilledev-bug|data-bug=/);
  assert.match(page,/stilledev-music\.js/);
}
function exercise({motion=true,cores=6,missing=false,slow=false}={}) {
  const events={}, queue=new Map(), listeners=[], stats={draws:0,contexts:0};
  let callback, now=0,id=0;
  const still="/assets/meta/stille-core.webp?v=2";
  const image={src:still,naturalWidth:768,complete:false,style:{},addEventListener:(k,fn)=>{events[k]=fn;}};
  const ctx={clearRect(){},translate(){},rotate(){},scale(){},save(){},restore(){},drawImage(){stats.draws++;}};
  const canvas={hidden:true,getContext(){stats.contexts++;return missing?null:ctx;}};
  const moving=new Set();
  const layer={toggleAttribute(k,on){if(on)moving.add(k);else moving.delete(k);},style:{setProperty(){}}};
  const core={setAttribute(k){assert.equal(k,"data-cast")},parentElement:layer,clientWidth:750,getBoundingClientRect:()=>({left:0,top:0,width:750,height:750}),querySelector:s=>s==="img"?image:canvas};
  const listen=(k,f,options)=>{events[k]=f;listeners.push([k,options]);};
  const document={
    hidden:false,body:{matches:()=>false,classList:{contains:()=>true}},
    documentElement:{hasAttribute:()=>false},querySelector:s=>s===".stille-core"?core:s===".studio-horizon"?layer:null,
    getElementById:()=>null,addEventListener:listen
  };
  const sandbox={
    navigator:{hardwareConcurrency:cores},document,devicePixelRatio:3,performance:{now:()=>now},
    matchMedia:()=>({matches:!motion,addEventListener:listen}),addEventListener:listen,
    MutationObserver:class {observe(){}},
    IntersectionObserver:class {constructor(fn){callback=fn;}observe(){}},
    requestAnimationFrame:fn=>{queue.set(++id,fn);return id;},cancelAnimationFrame:id=>queue.delete(id)
  };
  sandbox.window=sandbox;
  vm.runInNewContext(js,sandbox);
  assert.equal(stats.contexts,0);
  callback([{isIntersecting:true}]);
  assert.equal(stats.contexts,0,"Wait until the cold image is ready");
  events.load();
  function tick(ms){now=ms;const list=[...queue.values()];queue.clear();list.forEach(fn=>fn(now));}
  tick(330);
  if(!motion || cores<=2 || missing) {
    assert.equal(image.src,still); assert.equal(moving.size,0);
    assert.equal(stats.draws,0);assert.equal(queue.size,0);assert.equal(canvas.hidden,true);
    return;
  }
  assert.equal(canvas.width,768);assert(moving.has("data-tide"));
  assert.equal(stats.draws,7);
  if(slow) {
    for(let i=1;i<=5;i++)tick(330+i*80);
    assert.equal(image.src,still);assert.equal(moving.size,0);
    assert.equal(canvas.hidden,true);
    tick(2500);events.scroll();
    assert.equal(queue.size,0);
    return;
  }
  tick(1500);
  assert.equal(queue.size,0);
  assert.equal(canvas.hidden,true);
  tick(2500);events.scroll();tick(2600);
  assert.equal(stats.draws,14);
  tick(4200);events.pointerdown({target:{},clientX:375,clientY:375});tick(4430);
  assert.equal(stats.draws,21);
  callback([{isIntersecting:false}]);events.wheel();
  assert.equal(moving.size,0);
  assert.equal(queue.size,0);
  assert.equal(image.style.visibility,"");
  assert.ok(listeners.find(([type,options])=>type==="touchmove" && options.passive));
  callback([{isIntersecting:true}]);
  document.hidden=true;events.visibilitychange();
  assert.equal(queue.size,0);
}
exercise();exercise({slow:true});exercise({motion:false});exercise({cores:2});exercise({missing:true});
console.log("Stille Core · on demand, seven segments, static fallback, passive scroll, offscreen suspension");
