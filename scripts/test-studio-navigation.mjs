import {readFileSync as file} from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

// Exercise the actual scene closure, starting inside the tag-click cooldown.
const scene = file("assets/js/app.1780406240914.js","utf8");
const init=scene.indexOf("_this.addFilter=async");
const end=scene.indexOf(',_this.bind("updateText"',init);
assert(init>0 && end>init);
const changes=[];
const local={
  get:name=>name==="disableFiltering",
  set:(k,v)=>changes.push([k,v]),
  messages:{div:{prepend(){}}},listen(){},
};
const sandbox={
  _this:local,defer:fn=>fn(),
  document:{createElement:()=>({
    setAttribute(){},addEventListener(){},dataset:{},style:{cssText:""},
    click(){return this.onclick({preventDefault(){},stopPropagation(){}})}
  })},
};
vm.runInNewContext(scene.slice(init,end),sandbox);
const close=await local.addFilter("<- Close",null,true,1400);
assert.equal(close.tabIndex,0);
await close.click();
assert.deepEqual(changes.map(r=>r[0]),["lastClick","Work/project"]);
assert.equal(changes[1][1],null);
close.onkeydown({key:"Enter",preventDefault(){}});
assert.equal(changes.filter(([k])=>k==="Work/project").length,2);

const source=file("oliver-portfolio/public/studio/entry.js","utf8"),window={};
vm.runInNewContext(source.slice(0,source.indexOf("window.dispatchEvent")),{window});
const cards=[...window.ecosystemProjects].reverse();
assert.deepEqual(cards.map(x=>x.name),["BudAI","Custom Development","Quick Fixes","Launch Check"]);
assert.deepEqual(cards.map(x=>x.description.slice(0,2)),["01","02","03","04"]);
console.log("Scene close, keyboard access and project order passed");

// A stale route must never leave the action for a closed project on screen.
let show, action;
const state = {
  bind(key, fn) { assert.equal(key, "Work/project"); show=fn; },
  get() { return null; }
};
const page = {
  head:{append(){}}, body:{append(el){ action=el; }},
  createElement:()=>({firstChild:{},insertAdjacentHTML(){},addEventListener(){}})
};
vm.runInNewContext(source,{window:{AppState:state,dispatchEvent(){}}, document:page,Event});
for (const [perma, href] of [
  ["launch-check","/oliver-stille/project/launch-check"],
  ["budai","/ecosystem/?mode=chat"],
  ["quick-fixes","/oliver-profile/studio/quick-fixes.html"],
  ["custom-websites","/oliver-profile/studio/brief.html"]
]) {
  show({perma});
  assert.equal(action.hidden,false);
  assert.equal(action.href,href);
  show(null);
  assert.equal(action.hidden,true);
}
show({perma:"scan"});
assert.equal(action.hidden,true);
console.log("Scene actions follow the open project");

// One shared menu in the top left on both surfaces.
assert.match(file("oliver-portfolio/index.html","utf8"),/stilledev-menu\.css/);
const labsHeader=file("oliver-portfolio/src/components/Header.vue","utf8");
assert.doesNotMatch(labsHeader,/stilledev-scene-nav|header-right/);
assert.match(labsHeader,/id="studio-links"[^]*Home[^]*BudAI[^]*data-portfolio-sound[^]*Toggle music[^]*Contact/);
const playground = file("ecosystem/client/index.html","utf8");
assert.doesNotMatch(playground,/stilledev-scene-nav/);
assert.match(playground,/aria-expanded="false" aria-controls="studio-links"/);
assert.match(playground,/id="studio-links"[\s\S]*Home[\s\S]*Labs[\s\S]*Custom Development[\s\S]*Quick Fixes[\s\S]*Launch Check[\s\S]*Contact/);
assert.match(playground,/<nav id="studio-links"[^]*?data-document-music[^]*?Music[^]*?<\/nav>/);
assert.doesNotMatch(playground,/class="jump"|Search tools/);
assert.doesNotMatch(file("ecosystem/client/app.js","utf8"),/jumpMenu|id="search"/);
for (const path of ["ecosystem/client/index.html","oliver-portfolio/index.html","oliver-stille.html"])
    assert.match(file(path,"utf8"),/stilledev-menu\.js/);

assert.doesNotMatch(scene,/frameEstate|gothenburg-estate/);
console.log("Shared Labs navigation and Sweden scene passed");

// Run the actual Work menu in both motion settings. A stale tool or duplicate
// entry can otherwise displace the launch planner on short screens.
const menuAt=scene.indexOf("_this.onInit=function(){",scene.indexOf('AppState.bind("CMSData/filterNote"'));
const menuEnd=scene.indexOf(",_this.addMessage=async",menuAt);
assert(menuAt>0 && menuEnd>menuAt);
for (const reduce of [false,true]) {
  const links=[];
  const chat={
    addMessage(title,color,animate) {
      assert.equal(title,"What are you looking for?");
      assert.equal(animate,!reduce);
    },
    addLink(title,href,animate,delay,shortcut) {
      assert.equal(animate,!reduce);
      assert.equal(shortcut,true);
      links.push([title,href]);
    }
  };
  vm.runInNewContext(scene.slice(menuAt,menuEnd),{_this:chat,window:{matchMedia:()=>({matches:reduce})}});
  chat.onInit();
  const expected=cards.map(card=>{
    show({perma:card.slug});
    return ["-> "+card.name,action.href];
  });
  assert.deepEqual(links,expected);
}
const landing=file("index.html","utf8");
assert.match(landing,/>We build websites, software and AI solutions\.<\/h1>/);
assert.match(landing,/>Designed around your business\. Built for your future\.<\/p>/);
assert.doesNotMatch(landing,/data-home-start|studio-start-project/);
console.log("Studio introduction and four Work destinations passed");
