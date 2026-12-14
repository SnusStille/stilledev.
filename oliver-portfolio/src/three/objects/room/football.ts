import { Box3, CircleGeometry, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry } from "three";
import { room } from ".";
import { raycast } from "../../utils/raycast";
import { sceneWeights } from "../../../animations/scenes";
import type { ClickableBox3 } from "../../types";
import gsap from "gsap";

const hit: ClickableBox3 = new Box3();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const radius=.223, ground=1.506;
let ball: Mesh<SphereGeometry, ShaderMaterial> | null = null;
let shadow: Mesh<CircleGeometry, MeshBasicMaterial> | null = null;
let speed=0,spin=0;
function kick() {
  if (!ball || sceneWeights.hero < .85) return;
  if (reduced.matches) { ball.rotation.y+=Math.PI/4; return; }
  speed=3.45;
  spin=8.5;
}
function init() {
  if (ball) return;
  // The twelve dark panels sit at the vertices of a regular icosahedron.
  ball=new Mesh(new SphereGeometry(radius,32,20),new ShaderMaterial({
    vertexShader:`varying vec3 N,P;
      void main(){ N=normalMatrix*normal;P=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 N,P;
      void main(){
        vec3 p=abs(normalize(P));
        vec3 d=(p+1.618034*p.yzx)*.525731;
        float panel=max(max(d.x,d.y),d.z);
        vec3 n=normalize(N);
        float diffuse=.57+.48*dot(n,normalize(vec3(-.44,.76,.61)));
        vec3 colour=mix(vec3(.96,.977,1.),vec3(.014,.092,.225),smoothstep(.897,.914,panel));
        colour+=vec3(.98,.67,.092)*(1.-smoothstep(.002,.012,abs(panel-.89)));
        gl_FragColor=vec4(colour*diffuse+.27*pow(max(0.,dot(n,normalize(vec3(-.4,.51,1.)))),27.),1.);
      }`
  }));
  ball.name="stille-ten";
  ball.position.set(-.42,ground+radius,1.88);
  shadow=new Mesh(new CircleGeometry(radius,28),new MeshBasicMaterial({color:0x001d30,transparent:true,opacity:.23,depthWrite:false}));
  shadow.position.copy(ball.position); shadow.position.y=ground;
  shadow.rotation.x=-Math.PI/2;
  room.group.add(ball,shadow);
  hit.onClick=kick;
  hit.hoverSound="hover";
  raycast.boxesToCheck.push(hit);
}
function tick() {
  if (!ball || !shadow) return;
  if (sceneWeights.hero<.85) {hit.makeEmpty();return;}
  if(speed!==0 || spin!==0) {
    const dt=Math.min(.05,gsap.ticker.deltaRatio(60)/60);
    speed-=9.81*dt;
    ball.position.y+=speed*dt;
    if(ball.position.y<ground+radius) {
      ball.position.y=ground+radius;
      speed=Math.abs(speed)>.65 ? -speed*.55 : 0;
      spin=speed===0?0:spin*.6;
    }
    ball.rotation.z+=spin*dt;
    ball.rotation.y+=.4*spin*dt;
    const h=ball.position.y-ground-radius;
    shadow.material.opacity=.23/(1+5*h);
    shadow.scale.setScalar(1+h*.5);
  }
  hit.setFromObject(ball).expandByScalar(.09);
}
function destroy() {
  const index=raycast.boxesToCheck.indexOf(hit);
  if(index>=0) raycast.boxesToCheck.splice(index,1);
  for(const item of [ball,shadow]) {
    item?.removeFromParent();
    item?.geometry.dispose();
    item?.material.dispose();
  }
  ball=null; shadow=null; speed=spin=0;
}
export const football={init,tick,destroy};
