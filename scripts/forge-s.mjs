// One relief in all three scenes. The chamber casts it from silver particles.
// Build one centered, non-indexed mesh with a circular rim and bevelled faces.
import { Shape, Path, ExtrudeGeometry, TorusGeometry, SphereGeometry } from "../oliver-portfolio/node_modules/three/build/three.module.js";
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
// Only the screen version carries a second, gimballed rail. Keep the
// underlying silhouette unchanged for print, favicons and the masks.
function addRailPart(geometry) {
    const { position, normal, uv } = geometry.toNonIndexed().attributes;
    mesh.position.push(...position.array);
    mesh.normal.push(...normal.array);
    mesh.uv.push(...uv.array);
}
const railRadius = .391;
addRailPart(new TorusGeometry(railRadius, .0034, 8, 144));
for (const [phase, size] of [[0,.013],[.126,.005],[Math.PI,.0075]]) {
    addRailPart(new SphereGeometry(size, 16, 10).translate(
        railRadius*Math.cos(phase), railRadius*Math.sin(phase), 0));
}
const outer=ring+rim;
mesh.boundingBox={min:{x:-.41,y:-.41,z:-.41},max:{x:.41,y:.41,z:.41}};
mesh.boundingSphere={center:{x:0,y:0,z:0},radius:.41};
const file="assets/geometry/home/orbit-s.json";
writeFileSync("dist/"+file,JSON.stringify(mesh,(_,n)=>typeof n==="number"?+n.toFixed(6):n));

// Check both the editor and production data, including which layers actually render.
for (const suffix of ["",".1780406240914"]) {
    const config=JSON.parse(readFileSync("dist/assets/data/uil"+suffix+".json","utf8"));
    for (const layer of ["2_About","8_ParticleTest","18_TreeScene"]) {
        if(config["INPUT_Config_"+layer+"_geometry"].src!==file) throw Error("Unexpected mark on "+layer);
    }
    if(config.sl_TreeScene_18_deleted || !config.INPUT_Config_18_TreeScene_visible ||
       config.sl_TreeScene_22_deleted || config.INPUT_Config_22_TreeScene_custom!=="LogoParticle" ||
       config.INPUT_P_Element_0_LogoParticle_config_shader!=="LogoParticleShader") {
        throw Error("The chamber requires both the shared relief and its particle pass");
    }
}

// Export the very same closed path for browser tabs, search and inline marks.
// Size the outline stroke to include the mesh bevel in the front projection.
const scale = 120 / outer;
const outline = shape.getPoints().map(p =>
    [128+p.x*scale,128-p.y*scale].map(n=>n.toFixed(2)).join(" ")
).join("L");
function badge(tile=false,mono=false) {
    const ink = mono ? "black" : "url(#silver)";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="Stilledev">
<title>Stilledev</title>
${tile?'<rect width="256" height="256" rx="56" fill="#060f15"/>':''}
${mono?'':`<defs><linearGradient id="silver" x1="24%" y1="0%" x2="64%" y2="100%">
<stop stop-color="#fcffff"/><stop offset=".2" stop-color="#aec1cd"/><stop offset=".39" stop-color="#e4faff"/>
<stop offset=".5" stop-color="#ffffff"/><stop offset=".73" stop-color="#93acbf"/><stop offset=".94" stop-color="#eaffff"/><stop offset="1" stop-color="#b3c2d0"/>
</linearGradient></defs>`}
<circle cx="128" cy="128" r="${(ring*scale).toFixed(3)}" fill="none" stroke="${ink}" stroke-width="${(2*rim*scale).toFixed(3)}"/>
<path d="M${outline}Z" fill="${ink}" stroke="${ink}" stroke-linejoin="round" stroke-width="${(2*bevel*scale).toFixed(3)}"/>
</svg>\n`;
}
for (const [name,svg] of [["stilledev",badge()],["stilledev-icon",badge(true)],["safari-pinned-tab",badge(false,true)]]) {
    const path="assets/meta/"+name+".svg";
    if(process.argv.includes("--export-icons")) writeFileSync(path,svg);
    writeFileSync("dist/"+path,svg);
}
