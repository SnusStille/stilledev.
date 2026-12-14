// Exercise the shipped frame callback with the built relief, without a GPU.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const bundle = readFileSync("dist/assets/js/app.1780406240914.js", "utf8");
const relief = JSON.parse(readFileSync("dist/assets/geometry/home/orbit-s.json", "utf8"));
const motionStart = bundle.indexOf("function studioMarkMotion(");
assert(motionStart >= 0);
for (const chamber of [false, true]) {
    assert(bundle.includes("_this.startRender(studioMarkMotion(_this, " + chamber + "))"));
}
const math = Object.create(Math);
math.radians = x => Math.PI * x / 180;
math.clamp = (x,a,b) => Math.min(b,Math.max(a,x));
math.lerp = (to,from,k) => from + (to-from)*k;
math.smoothStep = (a,b,x) => {
    const t = math.clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
};

function exercise(phone, fps, chamber) {
    const reduced = {matches:false};
    const Mouse = {down:false, delta:{x:0}}, Render = {TIME:0};
    const motion = runInNewContext(bundle.slice(motionStart) + "\nstudioMarkMotion", {
        Math:math, Device:{mobile:phone ? {phone} : false}, Mouse, Render,
        matchMedia:() => reduced,
        Geometry:class { addAttribute(key, value) {this[key]=value;} },
        GeometryAttribute:class { constructor(array) {this.array=array;} },
        Shader:class { constructor(name, uniforms) {this.uniforms=uniforms;} },
        Points:class { constructor(geometry, shader) {Object.assign(this,{geometry,shader});} }
    });
    const rest = chamber ? Math.PI : 0;
    const logo = {
        position:{y:chamber ? 4.29 : 0}, rotation:{x:0,y:rest}, renderOrder:1,
        shader:{uniforms:{uScrollDelta:{value:0},uScatter:{value:0}}},
        geometry:{attributes:{position:{array:relief.position}}}, add(child){this.child=child;}
    };
    const scene = {layers:{logo},scrollProgress:.5};
    const tick = motion(scene,chamber);
    const step = frames => {
        for(let i=0;i<frames;i++) { Render.TIME += 1000/fps; tick(); }
    };
    step(fps/2);
    if(chamber) {
        assert(logo.child.geometry.position.array.every(Number.isFinite));
        assert(logo.child.visible && logo.shader.uniforms.uScatter.value > .2);
    }
    const start = logo.rotation.y;
    step(fps*2);
    assert(Math.abs(logo.rotation.y-start)>.08, "Idle motion stopped");
    assert.equal(logo.shader.uniforms.uScatter.value,0);
    Mouse.down=true;
    Mouse.delta.x=1000/fps;
    step(fps);
    assert(Math.abs(logo.rotation.y-start)>1, "Drag travel is restricted");
    Mouse.down=false;
    scene.scrollProgress=.2;
    step(fps);
    if(chamber) assert(logo.shader.uniforms.uScatter.value>.5, "Reverse scroll did not release the grains");
    reduced.matches=true;
    step(fps);
    assert.equal(logo.rotation.y,rest);
    assert.equal(logo.shader.uniforms.uScatter.value,0);
    if(chamber) assert.equal(logo.child.visible,false);
}
for (const fps of [30,60,120]) for (const phone of [false,true]) {
    exercise(phone,fps,false);
    exercise(phone,fps,true);
}
console.log("Studio mark motion passed at 30, 60 and 120 fps");
