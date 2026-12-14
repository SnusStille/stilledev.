import { Box3, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, Vector3 } from "three";
import { scene } from "../core/scene";
import { room } from "./room";
import { sceneWeights } from "../../animations/scenes";
import { aboutProgress } from "../../animations/transitions/about";
import { raycast } from "../utils/raycast";
import type { ClickableBox3 } from "../types";

// One folded sheet: a study on the noticeboard, a scan in About, then a
// letter on the quay. All three are instances of the same creased geometry.
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
function fold(){
  const coords:number[]=[], colors:number[]=[];
  type Point=[number,number,number];
  function facet(a:Point,b:Point,c:Point,value:string) {
    const ink=new Color(value);
    coords.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(ink.r,ink.g,ink.b);
  }
  const nose:Point=[.75,0,0], tail:Point=[-.56,-.21,0];
  for (const sign of [-1,1]){
    const root:Point=[-.43,.04,.096*sign],wing:Point=[-.61,.24,.63*sign];
    const trim:Point=[-.57,.203,.53*sign];
    facet(nose,tail,root,sign===1?"#406986":"#97c2da");
    facet(nose,root,trim,sign===1?"#dbecf4":"#fffaf1");
    facet(nose,trim,wing,"#fdb645");
    facet(nose,wing,[-.56,.31,.627*sign],"#468296");
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(coords,3));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  return geometry;
}
type Letter = Mesh<BufferGeometry,MeshBasicMaterial>;
let pinned:Letter|null=null,scan:Letter|null=null,letter:Letter|null=null;
let start:number|null=null,arrived=false;
const hit:ClickableBox3=new Box3();
const axis=new Vector3(1,0,0),heading=new Vector3();
const path = new CatmullRomCurve3([
  new Vector3(1.34,.14,.08),new Vector3(2.36,1.34,-.6),
  new Vector3(2.3,3.54,-1.7),new Vector3(1.24,4.84,-3.3),
  new Vector3(-1.6,5.25,-5.5),new Vector3(-3.3,4.31,-8.4),
  new Vector3(-2.2,3.13,-13),new Vector3(2.84,2.4,-21),
]);
export function launchLetter(){
  if(!reduced.matches && start===null && sceneWeights.contact>.75) start=performance.now();
}
function init(){
  const geometry=fold();
  const paper=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  pinned=new Mesh(geometry,paper);
  pinned.position.set(-2.405,4.34,.07);
  pinned.rotation.set(.16,-Math.PI/2, .4,"YZX");
  pinned.scale.setScalar(.68);
  room.group.add(pinned);
  scan=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide,wireframe:true,color:0x8cfff3,depthWrite:false,transparent:true}));
  scan.renderOrder=27;
  letter=new Mesh(geometry,paper.clone());
  letter.material.transparent=true;
  letter.renderOrder=23;
  scan.visible=letter.visible=false;
  scene.instance.add(scan,letter);
  hit.onClick=launchLetter;
  hit.hoverSound="hover";
  raycast.boxesToCheck.push(hit);
}
function tick(time:number){
  if (!scan || !letter) return;
  const amount=sceneWeights.about;
  scan.visible=amount>.05 && sceneWeights.contact<.01;
  if(scan.visible) {
    const t=reduced.matches?0:time;
    const a=aboutProgress.value*Math.PI*.7-.7;
    scan.position.set(1.42+.16*Math.cos(a),2.7+.45*Math.sin(a)+.11*Math.sin(t*1.6),6+Math.sin(a));
    scan.rotation.set(.43,-a-.41,.19+.1*Math.sin(t));
    scan.scale.setScalar(.52*amount);
    scan.material.opacity=amount*.89;
  }
  letter.visible=sceneWeights.contact>.02;
  if(!letter.visible){
    arrived=false;
    start=null;
    hit.makeEmpty();
    return;
  }
  if(!arrived && sceneWeights.contact>.91){
    arrived=true;
    launchLetter();
  }
  const age=start===null || reduced.matches?0:(performance.now()-start)/1000;
  if(age>6.7 || reduced.matches) start=null;
  const u=Math.min(1,Math.max(0,(age-.42)/5.55));
  if(start!==null){
    path.getPoint(u,letter.position);
    path.getTangent(u,heading);
    letter.quaternion.setFromUnitVectors(axis,heading);
    letter.rotateX(.45*Math.sin(10*u)-.24);
    letter.material.opacity=Math.min(1,(1-u)*7);
    hit.makeEmpty();
  } else {
    letter.position.set(1.34,.14,.08);
    letter.rotation.set(.13,-.76,.10);
    letter.material.opacity=1;
  }
  letter.position.y-=13;
  letter.scale.setScalar(.56);
  if(start===null && !reduced.matches) hit.setFromObject(letter).expandByScalar(.16);
}
function destroy(){
  const i=raycast.boxesToCheck.indexOf(hit);
  if(i>=0)raycast.boxesToCheck.splice(i,1);
  hit.makeEmpty();
  letter?.geometry.dispose();
  for(const item of [pinned,scan,letter]){
    item?.removeFromParent();
    item?.material.dispose();
  }
  pinned=scan=letter=null;
  start=null;
  arrived=false;
}
export const post={init,tick,destroy};
