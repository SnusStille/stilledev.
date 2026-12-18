import { Box3, BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { room } from ".";
import { raycast } from "../../utils/raycast";
import { sceneWeights } from "../../../animations/scenes";
import type { ClickableBox3 } from "../../types";

// A miniature west coast estate. Wheels and lamps share the same draw as the body.
let car: Mesh<BufferGeometry,ShaderMaterial> | null = null;
const hit: ClickableBox3 = new Box3();
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const lamps={value:0};
let started=-10;

function build() {
  const parts: BufferGeometry[]=[];
  function paint(g:BufferGeometry,colour:string,light=0) {
    const {r,g:green,b}=new Color(colour).convertLinearToSRGB();
    const attr=[];
    for(let i=0;i<g.getAttribute("position").count;i++) attr.push(r,green,b,light);
    g.setAttribute("paint",new Float32BufferAttribute(attr,4));
    parts.push(g);
  }
  function block(x:number,y:number,z:number,w:number,h:number,d:number,tint:string,light=0) {
    paint(new BoxGeometry(w,h,d).translate(x,y,z),tint,light);
  }
  const ice="#a0c6d9", steel="#d6e1ea",black="#132134";
  block(0,.122,0,.736,.126,.284,ice);
  block(-.088,.235,0,.53,.105,.26,black);
  block(-.088,.296,0,.55,.019,.283,steel);
  block(.372,.13,0,.009,.085,.136,black);
  for(const s of [-1,1]) {
    block(s*.35,.085,0,.071,.034,.31,black);
    block(.375,.149,.106*s,.012,.05,.058,"#fde6ae",1);
    block(-.37,.149,.113*s,.009,.066,.047,"#fb4536",1);
    block(0,.139,.144*s,.727,.012,.006,black);
    block(-.102,.314,.11*s,.421,.014,.013,black);
    for(const x of [-.35,-.18,.012,.174]) block(x,.23,.134*s,.016,.111,.014,ice);
    for(const x of [-.224,.226]) {
      for(const [r,d,z,tint] of [[.07,.05,.145,"#0a1421"],[.044,.009,.173,steel],[.027,.01,.177,"#445569"]] as const)
        paint(new CylinderGeometry(r,r,d,16).rotateX(Math.PI/2).translate(x,.071,s*z),tint);
    }
  }
  const geometry=mergeGeometries(parts)!;
  parts.forEach(p=>p.dispose());
  return geometry;
}
function init() {
  if(car) return;
  car=new Mesh(build(),new ShaderMaterial({
    uniforms:{lamps},
    vertexShader:`
      attribute vec4 paint;
      varying vec4 pigment;
      varying vec3 N;
      void main(){
        pigment=paint;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 pigment;
      varying vec3 N;
      uniform float lamps;
      void main(){
        vec3 n=normalize(N);
        float sky=.78+.27*dot(n,normalize(vec3(.4,.8,.54)));
        gl_FragColor=vec4(pigment.rgb*(sky+pigment.a*lamps),1.);
      }`
  }));
  car.name="Göteborg · 1985";
  car.rotation.y=-.63;
  room.group.add(car);
  hit.hoverSound="hover";
  hit.onClick=()=>{started=performance.now()/1000;};
  raycast.boxesToCheck.push(hit);
}
function tick() {
  if(!car) return;
  if(sceneWeights.hero<.85) {hit.makeEmpty();return;}
  const elapsed=performance.now()/1000-started;
  const travel=elapsed<2.8 && !reduced.matches ? .11*Math.sin(Math.PI*elapsed/2.8)**2 : 0;
  lamps.value=elapsed<2.8 ? 1 : 0;
  car.position.set(-.42+.8*travel,1.507,1.88+.6*travel);
  hit.setFromObject(car).expandByScalar(.04);
}
function destroy() {
  const index=raycast.boxesToCheck.indexOf(hit);
  if(index>=0)raycast.boxesToCheck.splice(index,1);
  car?.removeFromParent();
  car?.geometry.dispose();
  car?.material.dispose();
  car=null; started=-10;
}
export const estate={init,tick,destroy};
