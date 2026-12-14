import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color,
  CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial, TubeGeometry, Vector3
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { exposure } from "./daylight";
import { scene } from "../core/scene";
import { room } from "./room";
import { sceneWeights } from "../../animations/scenes";
import fragmentShader from "../shaders/architecture.glsl";

// Local dimensions are in the GLB coordinate frame. Bake the joinery,
// brasswork and luminaires into one indexed draw per location.
function workshop() {
  const parts: BufferGeometry[] = [];
  function add(g:BufferGeometry, paint:string, surface=0) {
    const n=g.getAttribute("position").count;
    const tint=new Color(paint).convertLinearToSRGB();
    const data=new Float32Array(4*n);
    for(let i=0;i<n;i++) data.set([tint.r,tint.g,tint.b,surface],4*i);
    g.setAttribute("finish",new BufferAttribute(data,4));
    parts.push(g);
  }
  function block(x:number,y:number,z:number,w:number,h:number,d:number,paint:string,finish=0) {
    add(new BoxGeometry(w,h,d).translate(x,y,z),paint,finish);
  }
  function turned(x:number,y:number,z:number,top:number,base:number,h:number,paint:string,finish=0) {
    add(new CylinderGeometry(top,base,h,24).translate(x,y,z),paint,finish);
  }
  function cable(a:Vector3,b:Vector3,dip:number,r:number,paint:string,finish=0) {
    const c=a.clone().lerp(b,.5);
    c.y-=dip;
    add(new TubeGeometry(new CatmullRomCurve3([a,c,b]),18,r,6,false),paint,finish);
  }
  function finish(outside:boolean) {
    const geometry=mergeGeometries(parts,false);
    for(const part of parts) part.dispose();
    const mesh=new Mesh(geometry,new ShaderMaterial({
      uniforms:{sun:{value:exposure}}, defines:{PIER:outside?1:0},
      side:DoubleSide,
      vertexShader:`
        attribute vec4 finish;
        varying vec4 paint;
        varying vec3 p,n;
        void main(){
          p=position; n=normal; paint=finish;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader,
    }));
    mesh.name=outside ? "West quay" : "Studio overlooking the sound";
    // Draw beneath the existing baked AO receivers.
    mesh.renderOrder=-1500;
    return mesh;
  }
  return {block,turned,cable,finish};
}
const steel="#283847", brass="#cb9556", light="#ffdf9a", amber="#ffac53";
function studio(){
  const {block,turned,cable,finish}=workshop();
  block(5,-.108,-4,18,.20,19,"#80563f",1);
  // Wall behind the corkboard. The tall clerestory continues above the wall.
  block(-2.90,2.95,-4,.24,5.9,18,"#233341",2);
  block(-2.73,5.91,-4,.32,.16,18,steel);
  block(-2.64,5.816,-4,.08,.024,18,amber,3);
  block(-2.71,.19,-4,.14,.38,18,steel);
  block(-2.63,.37,-4,.03,.025,18,brass);
  for(let i=0;i<38;i++){
    const z=4.82-.22*i;
    if(z>2.31 || z< -1.88) block(-2.745,3.045,z,.058,5.35,.143,"#82563f",2);
  }
  // Wrap-around steel casements. Sills, transoms and a brass glazing bead.
  for(let i=0;i<8;i++){
    if(i===1) continue;
    const z=4.95-2.65*i;
    block(-2.82,10.45,z,.18,9,.095,steel);
    block(-2.715,10.45,z-.03,.025,9,.025,"#667e8a");
  }
  block(-2.82,9.34,-4,.15,.07,18,steel);
  block(5,.46,5.06,16,.91,.18,"#243749");
  block(5,.956,4.92,16,.12,.58,"#925837",2);
  block(5,.89,4.67,16,.022,.035,amber,3);
  for(let i=0;i<7;i++){
    if(i===2) continue;
    const x=-2.83+2.65*i-(i===1 ? 1.14 : 0);
    block(x,7.6,5.02,.105,15,.20,steel);
    block(x+.048,7.6,4.915,.016,15,.019,"#819a9d");
  }
  for(const h of [5.92,8.35]) block(5,h,5.02,16,.1,.18,steel);
  // A pair of spun-metal shades, suspended on cloth flex.
  for (const [x,y,z] of [[-1.08,4.88,4.06],[-.19,5.57,4.23]] as const) {
    turned(x,y+5,z,.012,.012,9.7,steel);
    turned(x,y+.23,z,.089,.092,.23,brass);
    turned(x,y+.06,z,.13,.376,.225,"#245059");
    turned(x,y-.076,z,.381,.381,.054,brass);
    turned(x,y-.129,z,.357,.283,.073,light,3);
  }
  // Low voltage lead between the pendant and its suspension hook.
  cable(new Vector3(-1.08,6.51,4.06),new Vector3(-.19,6.73,4.23),.46,.012,steel);
  block(-2.31,3.83,3.47,.05,.024,1.58,light,3);
  return finish(false);
}
function wharf(){
  const {block,turned,cable,finish}=workshop();
  block(0,-.153,2.9,26,.29,15.2,"#724d3c",1);
  block(0,.035,-4.58,26,.12,.24,"#73533e",2);
  for(let i=-4;i<=4;i++) {
    const x=3.12*i+1.56;
    turned(x,.58,-4.55,.105,.126,1.25,steel);
    turned(x,1.19,-4.55,.138,.138,.09,brass);
    turned(x,1.316,-4.55,.094,.1,.18,light,3);
    turned(x,1.438,-4.55,.027,.145,.096,steel);
    turned(x,.12,-4.55,.18,.18,.17,brass);
    if(i<4) {
      cable(new Vector3(x,1.05,-4.55),new Vector3(x+3.12,1.05,-4.55),.28,.026,"#b08e68");
      cable(new Vector3(x,.625,-4.55),new Vector3(x+3.12,.625,-4.55),.23,.014,steel);
    }
  }
  return finish(true);
}

let loft:Mesh<BufferGeometry,ShaderMaterial> | null=null;
let deck:Mesh<BufferGeometry,ShaderMaterial> | null=null;
const quay=new Group();
quay.position.set(0,-13,0);
function init(){
  loft=studio();
  room.group.add(loft);
  deck=wharf();
  quay.add(deck);
  scene.instance.add(quay);
  tick();
}
function tick(){
  quay.visible=sceneWeights.contact>.001;
}
function destroy(){
  for(const obj of [loft,deck]){
    obj?.removeFromParent();
    obj?.geometry.dispose();
    obj?.material.dispose();
  }
  quay.removeFromParent();
  loft=deck=null;
}
export const architecture={init,tick,destroy};
