import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import ts from "../oliver-portfolio/node_modules/typescript/lib/typescript.js";
import * as three from "../oliver-portfolio/node_modules/three/build/three.module.js";
import {mergeGeometries} from "../oliver-portfolio/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js";

// Drive the actual preview clock, mesh builders and paper flight with a
// controllable clock. The GL draw itself is exercised in the browser.
const scene = {instance:new three.Scene()};
const room = {group:new three.Group()};
const sky = new three.Vector4(.12,.03,0,0);
const sceneWeights={hero:1,about:0,contact:0};
const raycast={boxesToCheck:[]};
let now=0;
const media={matches:false};
const modules={
    three, vue:{ref:value=>({value})},
    "./climate":{sky},
    "../../animations/scenes":{sceneWeights},
    "../../animations/transitions/about":{aboutProgress:{value:.4}},
    "../core/scene":{scene}, "./room":{room}, "../utils/raycast":{raycast},
    "../shaders/architecture.glsl":{default:""},
    "three/examples/jsm/utils/BufferGeometryUtils.js":{mergeGeometries},
};
function source(name){
    const exports={};
    const text=readFileSync("oliver-portfolio/src/three/objects/"+name+".ts","utf8");
    const {outputText}=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
    runInNewContext(outputText,{exports,performance:{now:()=>now},matchMedia:()=>media,
        require:key=>{assert(Object.hasOwn(modules,key),key);return modules[key];}});
    return exports;
}
modules["./climate"].sunPosition=source("climate").sunPosition;
modules["./solarDay"]=source("solarDay");
const preview=source("daylight");
modules["./daylight"]=preview;
preview.toggleDay();
assert(preview.sampleTime.value);
assert.notEqual(sky.x,preview.exposure.x);
now=12001;preview.updateDay();
assert.equal(preview.sampleTime.value,"");
assert(preview.exposure.equals(sky));
preview.toggleDay();sceneWeights.hero=.25;preview.updateDay();
assert(preview.exposure.equals(sky),"leaving the desk restores the actual sun");

const {architecture}=source("architecture"), {post}=source("post");
for (const reduced of [false,true]) {
    media.matches=reduced;
    Object.assign(sceneWeights,{hero:1,about:0,contact:0});
    architecture.init();post.init();
    post.tick(0);
    const [studio,sketch]=room.group.children;
    assert(studio.geometry.index.count<60000,"keep the studio under 20k triangles");
    assert.equal(studio.material.uniforms.sun.value,preview.exposure);
    assert.equal(scene.instance.children[0].visible,false);
    const [,scan,letter]=scene.instance.children;
    assert.equal(sketch.geometry,letter.geometry);
    Object.assign(sceneWeights,{hero:0,about:1});
    post.tick(2);
    assert(scan.visible && !letter.visible);
    Object.assign(sceneWeights,{about:0,contact:1});
    architecture.tick();post.tick(3);
    const origin=letter.position.clone();
    now+=2300;post.tick(5.3);
    assert.equal(origin.equals(letter.position),reduced);
    assert(!scan.visible && letter.visible && scene.instance.children[0].visible);
    now+=5000;post.tick(10.3);
    assert(letter.position.equals(origin));
    architecture.destroy();post.destroy();
    assert.equal(scene.instance.children.length+room.group.children.length+raycast.boxesToCheck.length,0);
}
console.log("Studio film passed: day preview, geometry, launch, reduced motion and scene teardown.");

// Exercise the real harbour mesh, picking, shooting stars and repeat visits.
modules["../../../utils/sizes"]={sizes:{width:390,height:844,isLandscape:false}};
modules["../../core/scene"]={scene};
modules["../../utils/raycast"]={raycast};
modules["../../../animations/scenes"]={sceneWeights};
modules["../daylight"]=preview;
modules["../climate"]={air:new three.Vector4()};
const {schooner,meteor}=source("contact/schooner");
for(const reduced of [false,true]){
    media.matches=reduced;
    schooner.init();
    sceneWeights.contact=1;
    schooner.tick(3);
    const [ship]=scene.instance.children;
    assert.equal(ship.visible,true);
    assert(ship.geometry.attributes.position.count<5000);
    const target=raycast.boxesToCheck.at(-1);
    assert(!target.isEmpty());
    target.onClick();
    now+=1400;
    schooner.tick(5);
    assert(Math.abs(meteor.value-(reduced ? .7 : 1.4))<.001);
    now+=5000;
    schooner.tick(10);
    assert.equal(meteor.value,-1);
    sceneWeights.contact=0;
    schooner.tick(11);
    assert(target.isEmpty());
    schooner.destroy();
    assert(!raycast.boxesToCheck.includes(target));
}
const {patterns,sculpture,tide}=source("room/tide");
assert.equal(patterns.length,3);
for(const pattern of patterns) for(const phase of [0,1.3,4,6.28]){
    const first=sculpture(0,phase,pattern);
    const last=sculpture(2*Math.PI,phase,pattern);
    assert(Math.hypot(...last.map((v,i)=>v-first[i]))<1e-8,pattern+" should close in 3D");
    for(let i=0;i<128;i++){
        const angle=i*Math.PI/64;
        const [x,y,z]=sculpture(angle,phase,pattern);
        assert(Math.hypot(x,y)<=118.001 && Math.abs(z)<=37.001,pattern+" should fit the projector");
        assert.deepEqual([...tide(angle,phase,pattern)],[x,y]);
    }
}
const clips=readFileSync("oliver-portfolio/src/three/objects/avatar/animations.ts","utf8");
assert(!/sleeping|wake-up|snore/i.test(clips));
assert(!/snore|gasp/.test(readFileSync("oliver-portfolio/src/features/sounds/definitions/sprites.ts","utf8")));
console.log("Harbour animation, awake clip, sound library and Tide curve passed.");
