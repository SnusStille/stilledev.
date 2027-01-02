// Exercise the shipped frame callback with the real scene data, without a GPU.
// Exercise the damped drag, portrait framing and both halves of the cast.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const bundle = readFileSync("dist/assets/js/app.1780406240914.js", "utf8");
const scene = JSON.parse(readFileSync("dist/assets/data/uil.json", "utf8"));
const shaders = readFileSync("dist/assets/shaders/compiled.vs", "utf8");
const motionStart = bundle.indexOf("function studioPaneCopy(");
assert(motionStart >= 0);
assert(bundle.includes("_this.startRender(studioMarkMotion(_this));"), "About uses the restored callback");
assert(!bundle.includes("studioMarkMotion(_this, true)"), "Chamber has no autonomous badge callback");
assert.equal(scene.sl_TreeScene_18_deleted, undefined, "Chamber casts a shared metal badge");
assert.equal(scene.sl_TreeScene_22_deleted, undefined, "Original pre-Work LogoParticle layer is restored");
assert.equal(scene.INPUT_Config_22_TreeScene_custom, "LogoParticle");
assert(shaders.includes("float offset = pow((1.0 - uScroll), 2.5)"), "Original scroll-driven particle shader is active");
const particleShader = shaders.slice(shaders.indexOf("LogoParticleShader.glsl{@}"), shaders.indexOf("{@}sdfs.glsl{@}"));
assert(particleShader.includes("float orbit = step(.80, random.y);"), "The chamber S shares the studio's particle hoop");
assert(particleShader.includes("float r = 0.34 + 0.018 * (random.z - .5);"), "Hoop radius and rim match the solid mark");
assert(particleShader.indexOf("pos = mix(pos, halo, orbit);") < particleShader.indexOf("vec3 basePos = pos;"),
    "Anchored hoop particles return to the hoop rather than the letter");
assert(particleShader.includes("mix(1.0, .46, orbit)") && particleShader.includes("color=vec3(.96,.982,1.)"),
    "Hoop retains its fine point scale and neutral silver glints");
assert(particleShader.includes("pos = mix(pos, basePos, pow(random.z, 200.0));"), "Historic particle anchors remain intact");
assert(bundle.includes('assets/shaders/compiled.vs?v=argent-12'), "The updated shader is cache-busted with the app");
assert(!shaders.includes("{@}StudioGrains.glsl{@}"), "No duplicate chamber particle simulation remains");

for(const key of ["2_About","8_ParticleTest","18_TreeScene"]) {
    assert.equal(scene["INPUT_Config_"+key+"_geometry"].src,"assets/geometry/home/orbit-s.json");
}
assert(bundle.includes("metal.set(\"uAlpha\",k)") && particleShader.includes("smoothstep(.26,.445,uScroll)"));
assert.deepEqual(scene.MESH_Element_18_TreeSceneposition,scene.MESH_Element_22_TreeSceneposition);
const math = Object.create(Math);
math.radians = x => Math.PI * x / 180;
math.range = (x,a,b,c,d) => c + (x-a)/(b-a)*(d-c);
math.lerp = (to,from,k) => from + (to-from)*k;
class Vector2 {
    constructor(x=0,y=0){this.x=x;this.y=y;}
    lerp(other,k){this.x+=(other.x-this.x)*k;this.y+=(other.y-this.y)*k;return this;}
}
const helpers = runInNewContext(bundle.slice(motionStart) + "\n({studioPaneCopy,studioMarkMotion,studioDPR,studioFrameCap,studioPhoneMotion,studioGimbal})", {
    Math:math, Vector2, Device:{mobile:false}, Mouse:{down:false,delta:{x:0}}, Render:{TIME:0},
    matchMedia:() => ({matches:false})
});

for (let i=1;i<=16;i++) {
    const item = Object.freeze({title:"Work "+i, clientName:"Client "+i, projectLogo:"logo"+i});
    const publicText = helpers.studioPaneCopy(item,true);
    assert.equal(publicText.title,"Stilledev");
    assert.equal(publicText.clientName,"© 2026 Stilledev. All rights reserved.");
    assert.equal(publicText.projectLogo,null);
    assert.equal(helpers.studioPaneCopy(item,false),item);
}

function exercise(phone, fps) {
    const reduced = {matches:false};
    const Mouse = {down:false, delta:{x:0}}, Render = {TIME:0};
    const {studioMarkMotion:motion,studioPhoneMotion} = runInNewContext(bundle.slice(motionStart) + "\n({studioMarkMotion,studioPhoneMotion})", {
        Math:math, Vector2, Device:{mobile:phone ? {phone} : false}, Mouse, Render,
        matchMedia:query => query.includes("reduced-motion") ? reduced : {matches:false}
    });
    const logo = {
        position:{y:0}, rotation:{x:0,y:0},
        shader:{uniforms:{uScrollDelta:{value:0}}}
    };
    const state = {layers:{logo},scrollProgress:.5};
    const tick = motion(state);
    const step = frames => {
        for(let i=0;i<frames;i++) { Render.TIME += 1000/fps; tick(); }
    };
    step(fps/2);
    assert.equal(logo.position.y,0);
    const start=logo.rotation.y;
    step(fps*2);
    if(phone) assert(Math.abs(logo.rotation.y-start)>1.3,"Pocket mark visibly turns without scrolling");
    else assert.equal(logo.rotation.y,start,"Desktop holds its angle");
    assert.equal(logo.position.y,0);
    state.badgeLift=.79;
    state.scrollProgress=.2;
    step(1);
    assert(Math.abs(logo.position.y-1.99)<1e-6);
    const yaw=()=>logo.rotation.y-studioPhoneMotion(Render.TIME,{mobile:phone},false);
    assert(Math.abs(yaw())<1.27,"The extra scroll turn stays bounded");
    Mouse.down=true;
    Mouse.delta={x:2,y:24};
    step(fps);
    const expected=1.02*Math.tanh(.3*(phone?1.5:2.45)+(phone?.12:.32));
    assert(Math.abs(yaw()-expected)<1e-8,"Vertical swipes never accumulate sideways wobble");
    Mouse.delta={x:-1000/fps,y:0};
    step(fps);
    assert(expected-yaw()>.25,"Horizontal drag banks the relief");
    Mouse.down=false;
    step(fps*4);
    assert(Math.abs(yaw()-expected)<.001,"Drag settles to the same rest angle at every frame rate");
    for(let i=0;i<=fps*4;i++){
        state.scrollProgress=i/(fps*4);
        step(1);
        assert(Math.abs(yaw())<1.27 && Math.abs(logo.rotation.x)<.13);
    }
    reduced.matches=true;
    step(1);
    assert.equal(logo.rotation.y, 0, "Reduced motion holds a readable face");
    assert.equal(logo.shader.uniforms.uScrollDelta.value, 0);
    assert.equal(logo.rotation.x,0); assert.equal(logo.rotation.z,0);
}
for (const fps of [30,60,120]) for (const phone of [false,true]) exercise(phone,fps);

const gpu = tier => ({
    OVERSIZED:false,
    lt:n => tier < n,
    mobileLT:() => false
});
assert.equal(helpers.studioDPR(gpu(5), {pixelRatio:1,mobile:false}), 1, "Never supersample a 1x display");
assert.equal(helpers.studioDPR(gpu(5), {pixelRatio:3,mobile:false}), 1.5, "Desktop post-processing and canvas share a bounded DPR");
assert(bundle.includes("return window.AURA?Device.pixelRatio:World.DPR||studioDPR(GPU,Device)"), "Canvas uses the same DPR as World.NUKE");
assert.equal(helpers.studioFrameCap(gpu(5)), 60.001, "High-refresh GPUs have a 60 fps render budget");
assert.equal(helpers.studioFrameCap(gpu(1)), 30.001, "Low-tier GPUs retain their 30 fps budget");
assert.equal(helpers.studioPhoneMotion(1000, {mobile:false}, false), 0, "Desktop remains unchanged");
assert.equal(helpers.studioPhoneMotion(1000, {mobile:{phone:true}}, true), 0, "Reduced motion is respected");
assert.notEqual(helpers.studioPhoneMotion(1000, {mobile:{phone:true}}, false), helpers.studioPhoneMotion(2000, {mobile:{phone:true}}, false), "Phone chamber animates with time");
assert.equal(bundle.split('studioPhoneMotion(Render.TIME, Device, false)').length - 1, 2, "Both scenes use phone motion");
console.log("Studio mark motion and render budgets passed at 30, 60 and 120 fps");

const touch = runInNewContext(bundle.slice(motionStart) + "\n({studioPhoneMotion, studioGimbal})", {
    Math:math, matchMedia:q=>({matches:q.includes("coarse")})
});
assert.notEqual(touch.studioPhoneMotion(1000,{mobile:false},false),0);
for (let t=0; t<5000; t+=50) {
    const at = ms => {
        const r={y:touch.studioPhoneMotion(ms,{mobile:{}},false)};
        touch.studioGimbal(r,ms,true);
        return r;
    };
    const a=at(t), b=at(t+450);
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>.042, "No flat spots during the turn");
}

// Exercise the real TreeScene cast, with the nested fragment used at runtime.
const start=bundle.indexOf("const cast=()=>");
const end=bundle.indexOf("    cast();",start);
const dust={rotation:{},position:{}}, logo={rotation:{},position:{},shader:{uniforms:{}}};
const live={_this:{scrollProgress:0},logo,logo_particle:{group:dust},metal:{set(){}},reduced:{matches:false},
    matchMedia:()=>({matches:false}),Device:{mobile:true},Render:{TIME:1200},Math:math};
const cast=runInNewContext(bundle.slice(motionStart)+"\n"+bundle.slice(start,end)+"\ncast",live);
for(const p of [0,.28,.37,.45,.6,.35,.05,1]){
    live._this.scrollProgress=p;
    cast();
    assert.deepEqual(dust.rotation,logo.rotation);
    assert.equal(dust.position.y,logo.position.y);
    assert.equal(dust.visible,p<.445);
    assert.equal(logo.visible,p>.26);
}
assert(!shaders.includes("pos.xy=swivel"),"No second shader rotation on top of motion");
assert(shaders.includes("max(.001, fwidth(signedDist)"),"Flat MSDF texels never enter a zero-width smoothstep");
