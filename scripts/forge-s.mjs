// One solid relief for About and Footer. The pre-Work water chamber keeps the
// historic scroll-driven SDF LogoParticle from a4c0ce6 instead of this mesh.
// Build one centered, non-indexed mesh with a circular rim and bevelled faces.
import { Shape, Path, ExtrudeGeometry } from "../oliver-portfolio/node_modules/three/build/three.module.js";
import { readFileSync, writeFileSync } from "node:fs";

const radius = .122, stretch = .76, cap = Math.atan(.56), stroke = .048;
const ring = .34, rim = .009;
const shape = new Shape();
const bevel = .005;
const width = stroke - bevel;
function point(sign, x, y) {
    const p = [sign*x/stretch, sign*y];
    if (!shape.curves.length && !shape.currentPoint.lengthSq()) shape.moveTo(...p);
    else shape.lineTo(...p);
}
for (const sign of [1, -1]) {
    // From one tip through the waist to the opposite round cap.
    for (let i=0; i<=48; i++) {
        const a = cap + (1.5*Math.PI-cap)*i/48;
        point(sign,(radius+width)*Math.cos(a),radius+(radius+width)*Math.sin(a));
    }
    for (let i=1; i<=48; i++) {
        const a = 1.5*Math.PI - (1.5*Math.PI-cap)*i/48;
        point(-sign,(radius-width)*Math.cos(a),radius+(radius-width)*Math.sin(a));
    }
    for (let i=1; i<=15; i++) {
        const a = cap + Math.PI + Math.PI*i/16;
        point(-sign,radius*Math.cos(cap)+width*Math.cos(a),radius+radius*Math.sin(cap)+width*Math.sin(a));
    }
}
shape.closePath();
const hoop = new Shape();
hoop.absarc(0,0,ring+rim-.004,0,Math.PI*2,false);
const hole = new Path();
hole.absarc(0,0,ring-rim+.004,0,Math.PI*2,true);
hoop.holes.push(hole);
const mesh = {position:[],normal:[],uv:[]};
for (const [part,depth,edge] of [[shape,.044,bevel],[hoop,.02,.004]]) {
    const geo = new ExtrudeGeometry(part, {
        depth,curveSegments:56,bevelThickness:edge,bevelSize:edge,bevelSegments:3,
    });
    geo.translate(0,0,-depth/2);
    const {position, normal} = geo.attributes;
    mesh.position.push(...position.array);
    mesh.normal.push(...normal.array);
    for(let i=0;i<position.count;i++) mesh.uv.push(.5+position.getX(i)*1.32,.5+position.getY(i)*1.32);
}
const outer=ring+rim;
mesh.boundingBox={min:{x:-outer,y:-outer,z:-.027},max:{x:outer,y:outer,z:.027}};
mesh.boundingSphere={center:{x:0,y:0,z:0},radius:.35};
const file="assets/geometry/home/orbit-s.json";
writeFileSync("dist/"+file,JSON.stringify(mesh,(_,n)=>typeof n==="number"?+n.toFixed(6):n));

// Check both the editor and production data, including which layers actually render.
for (const suffix of ["",".1780406240914"]) {
    const config=JSON.parse(readFileSync("dist/assets/data/uil"+suffix+".json","utf8"));
    for (const layer of ["2_About","8_ParticleTest"]) {
        if(config["INPUT_Config_"+layer+"_geometry"].src!==file) throw Error("Unexpected mark on "+layer);
    }
    if(!config.sl_TreeScene_18_deleted || config.INPUT_Config_18_TreeScene_visible ||
       config.sl_TreeScene_22_deleted || config.INPUT_Config_22_TreeScene_custom!=="LogoParticle" ||
       config.INPUT_P_Element_0_LogoParticle_config_shader!=="LogoParticleShader") {
        throw Error("The chamber must keep the historic SDF LogoParticle without the later solid badge");
    }
}
