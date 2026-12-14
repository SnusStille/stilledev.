// Final mark. Two open bowls, a continuous curved spine and oblique cut ends.
// Build the same non-indexed mesh format as the scene loader, with planar UVs.
import { Shape, ExtrudeGeometry } from "../oliver-portfolio/node_modules/three/build/three.module.js";
import { writeFileSync } from "node:fs";
const s = new Shape();
s.moveTo(.244,.222);
s.bezierCurveTo(.152,.377,-.239,.382,-.245,.151);
s.bezierCurveTo(-.252,-.086,.118,-.024,.118,-.143);
s.bezierCurveTo(.118,-.247,-.109,-.241,-.172,-.131);
s.lineTo(-.265,-.213);
s.bezierCurveTo(-.162,-.39,.257,-.392,.257,-.132);
s.bezierCurveTo(.257,.101,-.109,.046,-.109,.154);
s.bezierCurveTo(-.109,.244,.092,.24,.155,.145);
s.closePath();
const geo = new ExtrudeGeometry(s, {
    depth:.052, curveSegments:22, bevelThickness:.012, bevelSize:.009, bevelSegments:4,
});
geo.center();
geo.computeBoundingSphere();
const { position, normal } = geo.attributes;
const uv = [];
for(let i=0;i<position.count;i++) uv.push(.5+position.getX(i)*1.44,.5+position.getY(i)*1.34);
writeFileSync("dist/assets/geometry/home/studio-s.json",JSON.stringify({
    position:Array.from(position.array),normal:Array.from(normal.array),uv,
    boundingBox:geo.boundingBox,boundingSphere:geo.boundingSphere
},(_,n)=>typeof n==="number"?+n.toFixed(6):n));
