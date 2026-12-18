import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from "three";
import { projection, sculpture } from "../room/tide";
import { renderTarget } from "../../core/renderTarget";

// Three graduated rails emerge from the projector. A single point buffer also
// holds the travelling lights. The existing camera supplies depth and parallax.
const count = 384;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let dial: Points<BufferGeometry, ShaderMaterial> | null = null;
let lastRevision = -1;
const uniforms = {
  uPrint: { value: 0 },
  uElapsed: { value: 0 },
  uAssembly: { value: 0 },
  uPixels: { value: 1 },
};
function init() {
  if (dial) return;
  const geometry = new BufferGeometry();
  const marks: number[] = [];
  for (let lane = 0; lane < 3; lane++) {
    for (let i = 0; i < count; i++) marks.push(i / count, lane, i % 24 === 0 ? 1 : 0);
    marks.push(0, lane, 2);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(marks, 3));
  geometry.setAttribute("aPrint",new Float32BufferAttribute(new Float32Array(marks.length),3));
  const material = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aPrint;
      uniform float uElapsed, uAssembly, uPixels, uPrint;
      varying vec3 vLight;
      varying float vBulb;
      void main(){
        float layer=position.y;
        float rate=.09+.028*layer;
        float phase=layer*2.09+uElapsed*rate*(layer==1.?-1.:1.);
        float bulb=step(1.5,position.z);
        float a=position.x*6.2831853+phase+bulb*uElapsed*.42;
        float radius=(1.61+.28*layer)*(.65+.35*uAssembly);
        vec3 p=vec3(radius*cos(a),.28+layer*.39+sin(a+phase)*(.18+.21*layer),radius*sin(a));
        // The three rails fold into the print and rise out of the projector.
        float angle=uElapsed*.18;
        vec3 printPos=aPrint;
        printPos.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*printPos.xz;
        p=mix(p,printPos,uPrint*smoothstep(.15,.88,uAssembly));
        p.y*=uAssembly;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float shimmer=pow(max(0.,cos(a-phase-uElapsed*.42)),14.);
        gl_PointSize=clamp((1.45+position.z*2.2+bulb*18.)*uPixels*9./(-mv.z),1.,48.);
        vLight=mix(vec3(.18,.72,1.),vec3(.65,1.,.85),layer*.5)*
          (.28+shimmer*.66+position.z*.2)*uAssembly;
        vBulb=bulb;
      }`,
    fragmentShader: `
      varying vec3 vLight;
      varying float vBulb;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float light=mix(1.-smoothstep(.05,1.,r),exp(-r*7.)*.48+exp(-r*67.),vBulb);
        gl_FragColor=vec4(vLight,light);
      }`,
  });
  dial=new Points(geometry,material);
  dial.renderOrder=17;
  dial.frustumCulled=false;
  dial.visible=false;
  renderTarget.scene.add(dial);
}
function tick(time:number, amount:number, dpi:number) {
  if (!dial) return;
  dial.visible=amount>.01;
  if (!dial.visible) return;
  if (lastRevision!==projection.revision) {
    lastRevision=projection.revision;
    uniforms.uPrint.value=lastRevision>0?1:0;
    if(lastRevision>0){
      const attr=dial.geometry.getAttribute("aPrint");
      for(let lane=0;lane<3;lane++){
        for(let i=0;i<=count;i++){
          const [x,y,z]=sculpture(i/count*Math.PI*2,projection.phase-lane*.3,projection.pattern);
          attr.setXYZ(lane*(count+1)+i,x*.016,.8+z*.014+lane*.13,y*.016);
        }
      }
      attr.needsUpdate=true;
    }
  }
  dial.position.set(0,0,6);
  uniforms.uElapsed.value=reduced.matches ? 1 : time;
  uniforms.uAssembly.value=amount;
  uniforms.uPixels.value=Math.min(2,dpi);
}
function destroy() {
  if (!dial) return;
  dial.removeFromParent();
  dial.geometry.dispose();
  dial.material.dispose();
  lastRevision=-1;
  dial=null;
}
export const armillary={init,tick,destroy};
