import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from "three";
import { scene } from "../../core/scene";
import { threeSizes } from "../../utils/sizes";

// The same two arcs and hoop as forge-s.mjs. Each lantern and its broken
// reflection share a seed, a clock and a single GPU draw with the entire fleet.
const clock={value:0}, aspect={value:1}, scale={value:1}, rise={value:0};
let lights:Points<BufferGeometry,ShaderMaterial>|null=null;
let start:number|null=null, previous=-1;
function init(){
  if(lights)return;
  const xyz:number[]=[], indices:number[]=[];
  function add(x:number,y:number,ring:boolean) {
    const id=indices.length/2;
    for(const mirror of [0,1]){
      xyz.push(x/.34,y/.34,mirror);
      indices.push(id+(ring?0:.5));
    }
  }
  for(let i=0;i<96;i++){
    const a=2*Math.PI*i/96;
    add(.34*Math.cos(a),.34*Math.sin(a),true);
  }
  const cap=Math.atan(.56);
  for(const sign of [-1,1]) for(const radius of [.093,.122,.151]){
    for(let i=0;i<31;i++){
      const a=cap+(Math.PI*1.5-cap)*i/30;
      add(sign*radius*Math.cos(a)/.76,sign*(.122+radius*Math.sin(a)),false);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute("position",new Float32BufferAttribute(xyz,3));
  geo.setAttribute("lampId",new Float32BufferAttribute(indices,1));
  lights=new Points(geo,new ShaderMaterial({
    uniforms:{clock,aspect,scale,rise},
    transparent:true,blending:AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute float lampId;
      uniform float aspect,scale,clock,rise;
      varying vec3 light;
      varying float mirror;
      void main(){
        float id=floor(lampId);
        mirror=position.z;
        float seed=fract(id*.618034);
        float angle=id*2.39996;
        float mobile=1.-step(.94,aspect);
        float radius=mix(.11,min(.075,aspect*.153),mobile);
        float k=smoothstep(.22*seed,.74+.26*seed,rise);
        vec2 orbit=vec2(cos(angle+5.*k),sin(angle+5.*k));
        float bank=.13*sin(clock*.72);
        vec2 shape=position.xy;
        shape.x*=cos(bank);
        vec2 centre=vec2(mix(.105,-.30,mobile)*aspect,mix(.404,.254,mobile));
        vec2 launch=vec2((seed-.5)*.81*aspect,.025+.016*sin(angle));
        vec2 p=mix(launch,centre+radius*shape,k);
        p+=radius*orbit*(.86*sin(3.141593*k)+.009*sin(clock+id));
        float z=1.+.21*sin(angle+4.*k)*(1.-k)+shape.x*radius*sin(bank);
        p=(p-centre)/z+centre;
        if(mirror>.5){
          p.y=-p.y*.81;
          p.x+=.013*sin(192.*p.y+clock*2.+seed*6.)+.008*sin(clock+angle);
        }
        float glint=.69+.31*sin(clock*2.+id*.55);
        vec3 hue=mix(vec3(.48,.92,1.),vec3(1.,.69,.32),step(.4,fract(lampId)));
        light=hue*(.72+glint*.62)*smoothstep(0.,.07,rise);
        if(mirror>.5) light*=.32*glint;
        gl_PointSize=scale*(mirror>.5?16.:7.+3.*glint)/z;
        gl_Position=vec4(2.*p.x/aspect,2.*(p.y-.115),.997,1.);
      }`,
    fragmentShader:`
      varying vec3 light;
      varying float mirror;
      void main(){
        vec2 q=gl_PointCoord-.5;
        if(mirror>.5)q.y*=4.;
        float d=dot(q,q);
        gl_FragColor=vec4(light,exp(-135.*d)+.23*exp(-19.*d));
      }`
  }));
  lights.frustumCulled=false;
  lights.visible=false;
  lights.renderOrder=-1900;
  scene.instance.add(lights);
}
function tick(t:number,weight:number,meteor:number,reduced:boolean) {
  if(!lights)return;
  lights.visible=weight>.87;
  if(!lights.visible){start=null;previous=-1;return;}
  if(start===null || (meteor>=0 && previous<0)) start=t;
  previous=meteor;
  clock.value=reduced?0:t;
  rise.value=reduced?1:Math.min(1,Math.max(0,(t-start)/4.3));
  aspect.value=threeSizes.width/Math.max(1,threeSizes.height);
  scale.value=threeSizes.pixelRatio*Math.min(1.6,Math.max(.7,threeSizes.height/780))*(aspect.value<.94?.72:1);
}
function destroy(){
  lights?.removeFromParent();
  lights?.geometry.dispose();lights?.material.dispose();
  lights=null;start=null;previous=-1;
}
export const lanterns={init,tick,destroy};
