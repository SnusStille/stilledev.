import { Box3, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from "three";
import { sizes } from "../../../utils/sizes";
import { scene } from "../../core/scene";
import { sceneWeights } from "../../../animations/scenes";
import { exposure } from "../daylight";
import { air } from "../climate";
import { raycast } from "../../utils/raycast";
import type { ClickableBox3 } from "../../types";

// A small west coast schooner. The cloth is cut into gores, each with a
// separate luff and belly. The hull, tackle, nav lights and sails share a draw.
type Point = [number, number, number];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let ship: Mesh<BufferGeometry,ShaderMaterial> | null = null;
const clock = { value: 0 };
export const meteor = { value:-1 };
let start = -20;
const target: ClickableBox3 = new Box3();
target.hoverSound="hover";
target.onClick=()=>{ start=performance.now()/1000; };
function rig(){
  const pos:number[]=[], colour:number[]=[];
  function triangle(a:Point,b:Point,c:Point,paint:string,light=0){
    const swatch = new Color(paint).convertLinearToSRGB();
    pos.push(...a,...b,...c);
    for(let i=0;i<3;i++) colour.push(swatch.r,swatch.g,swatch.b,light);
  }
  function panel(a:Point,b:Point,c:Point,d:Point,paint:string,light=0){
    triangle(a,b,c,paint,light);triangle(a,c,d,paint,light);
  }
  function line(a:Point,b:Point,r:number,paint:string,light=0) {
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    const corner=(p:Point,s:number):Point=>[p[0]+s*r*dy/l,p[1]-s*r*dx/l,p[2]];
    panel(corner(a,-1),corner(a,1),corner(b,1),corner(b,-1),paint,light);
  }
  function lamp(x:number,y:number,z:number,r=.036){
    panel([x-r,y,z],[x,y+r,z],[x+r,y,z],[x,y-r,z],"#ffe1a0",1);
  }
  const dark="#113442",copper="#bd773b",rope="#957559";
  for(const sign of [-1,1]){
    for(let i=0;i<22;i++){
      const side=(k:number,h:number):Point=>{
        const u=k/11-1;
        return [u*(2.45+.50*h),.03+.55*h+.22*u*u,sign*(.36+.17*h)*(1-u*u)];
      };
      panel(side(i,0),side(i,1),side(i+1,1),side(i+1,0),dark);
      for(const h of [.17,.90,1])line(side(i,h),side(i+1,h),h===1?.036:.016,h===.17?"#ef4e2f":"#ffd28d");
      if(i%2===1)lamp(...side(i,.52),.054);
    }
  }
  function sail(x:number,base:number,w:number,h:number,top:number,ink:string) {
    const at=(u:number,v:number):Point=>[
      x+w*u*(1-v+v*top),base+v*h+.22*u-.12*u*v,
      .075+Math.sin(Math.PI*u)*(.4-.28*v)+.095*Math.sin(3.14*v)
    ];
    for(let i=0;i<14;i++){
      const a=i/14,b=(i+1)/14;
      for(let j=0;j<7;j++){
        const c=j/7,d=(j+1)/7;
        panel(at(a,c),at(a,d),at(b,d),at(b,c),ink,.1);
      }
      if(i%4===0)line(at(a,0),at(a,1),.008,"#bb945f");
    }
    line(at(0,0),at(1,0),.035,copper);
    line(at(1,0),at(1,1),.011,rope);
  }
  for(const [x,h,w] of [[-1.10,4.78,1.96],[1.04,3.83,1.58]] as const) {
    line([x,.53,0],[x,h,0],.044,copper);
    line([x,.87,0],[x-.58,.56,.52],.018,rope);
    line([x,h-.1,0],[x-.9,.7,-.31],.014,rope);
    lamp(x,h,0,.07);
    sail(x+.05,.96,w,h-1.28,.07,"#fff0c9");
    for(let i=0;i<=10;i++) {
      const t=i/10;
      lamp(x+w*t,.92+.23*t-.19*Math.sin(Math.PI*t),.15,.038);
    }
  }
  line([-3.39,.87,0],[.2,.53,0],.04,copper);
  line([-3.35,.86,0],[-1.10,4.68,0],.014,rope);
  sail(-1.22,1,-1.99,3.28,.02,"#c66844");
  // Hand-sewn cross pennant.
  for(const [left,bottom,right,top,paint] of [[0,0,1,.6,"#0567ab"],[.32,0,.45,.6,"#ffcf33"],[0,.24,1,.36,"#ffcf33"]] as const){
    const pt=(a:number,b:number):Point=>[-1.10+a*.79,4.24+b*.79-a*.12,paint==="#0567ab"?.03:.041];
    panel(pt(left,bottom),pt(left,top),pt(right,top),pt(right,bottom),paint,.15);
  }
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(pos,3));
  geo.setAttribute("tint",new Float32BufferAttribute(colour,4));
  return geo;
}
function init(){
  if(ship)return;
  ship=new Mesh(rig(),new ShaderMaterial({
    uniforms:{uTime:clock,uSky:{value:exposure},uAir:{value:air}}, side:DoubleSide,
    vertexShader:`
    varying vec4 fabric;
    varying vec3 local;
    attribute vec4 tint;
    uniform vec4 uAir;
    uniform float uTime;
    void main(){
      vec3 p=position;
      float gust=sin(3.2*p.x-2.7*uTime+1.6*p.y);
      p.z+=smoothstep(.75,2.,p.y)*(.044+.06*uAir.w)*gust;
      local=p;
      fabric=tint;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying vec4 fabric;
    varying vec3 local;
    uniform vec4 uSky;
    void main(){
      float day=smoothstep(-.1,.24,uSky.x);
      vec3 n=normalize(cross(dFdx(local),dFdy(local)));
      float folded=.72+.27*dot(n,normalize(vec3(.94,.32,.5)));
      vec3 col=fabric.rgb*folded*mix(vec3(.26,.39,.55),vec3(.99,.97,.99),day);
      col+=vec3(.52,.25,.056)*exp(-abs(local.y-.92)*1.46);
      gl_FragColor=vec4(mix(col,fabric.rgb,step(.9,fabric.a)),1.);
    }`,
  }));
  raycast.boxesToCheck.push(target);
  ship.name="Göteborg · STILLE";
  ship.visible=false;
  scene.instance.add(ship);
}
function tick(time:number){
  if(!ship)return;
  ship.visible=sceneWeights.contact>.001;
  if(!ship.visible){
    target.makeEmpty();
    start=-20;
    meteor.value=-1;
    return;
  }
  const age=performance.now()/1000-start;
  meteor.value=age>4.7 ? -1 : still.matches ? .7 : age;
  const t=clock.value=still.matches?0:time;
  const mobile=!sizes.isLandscape;
  const aspect=sizes.width/sizes.height;
  const size=mobile ? Math.min(.78,aspect*1.14) : 1;
  ship.scale.setScalar(size);
  const x=mobile ? aspect*5.25 : Math.min(5.5,aspect*3.1);
  ship.position.set(x+size*.48*Math.sin(.28*t),-13.29+.052*Math.sin(1.48*t),-11);
  ship.rotation.set(.08*Math.sin(t*.86),-.22+.09*Math.sin(t*.4),.036*Math.sin(t*1.33));
  target.setFromObject(ship);
}
function destroy(){
  const index=raycast.boxesToCheck.indexOf(target);
  if(index>=0)raycast.boxesToCheck.splice(index,1);
  start=-20;
  meteor.value=-1;
  ship?.removeFromParent();ship?.geometry.dispose();ship?.material.dispose();ship=null;
}
export const schooner={init,tick,destroy};
