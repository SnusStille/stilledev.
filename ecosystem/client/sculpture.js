// A continuous brushed ribbon. Each tool has a different centreline, all
// sharing the same closed, elliptical cross-section and a single indexed mesh.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 uv;
uniform vec2 aspect, tilt;
uniform float time, kick, finish;
uniform bool threads;
uniform vec4 weights;
out vec3 normal, position;
out vec2 surface;
const float tau=6.28318530718;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 curve(float a) {
  vec2 dir=vec2(cos(a),sin(a));
  float wave=sin(a*3.+time*.35);
  vec3 knot=vec3((.61+.28*cos(a*3.))*vec2(cos(2.*a),sin(2.*a)), .36*sin(3.*a));
  vec3 build=vec3((.72+.1*cos(4.*a))*dir, .29*wave);
  vec3 autoPath=vec3(.99*dir.x,.51*sin(2.*a),.39*dir.y);
  vec3 scanPath=vec3(dir*.68,.09*sin(a*2.));
  return mat3(knot,build,autoPath)*weights.xyz+scanPath*weights.w;
}
void main() {
  // The travelling filaments use vertex IDs, no second mesh or buffers.
  if (threads) {
    float u=float(gl_VertexID%112)/111.;
    float row=float(gl_VertexID/112);
    float h=(row-13.5)/13.5;
    float angle=h*1.6+u*5.2+time*.36;
    float x=(u-.5)*5.75;
    float depth=sin(angle+h)*.34;
    float y=(.29*h+.42*cos(angle)+.28*sin(x*.93+time*.31))*(1.+.35*weights.y);
    y=mix(y,.69*h+.13*sin(time+x*3.),weights.y);
    position=vec3(x,y,depth);
    normal=vec3(0.,0.,1.);
    surface=vec2(u,row);
    gl_Position=vec4((position.xy+tilt*.18)*aspect,.69,1.-.14*depth);
    gl_PointSize=1.35+2.7*pow(max(0.,cos(15.*u+row*.36-time*2.9)),18.);
    return;
  }
  float a=uv.x*tau, b=uv.y*tau;
  vec3 c=curve(a), t=normalize(curve(a+.001)-curve(a-.001));
  vec3 x=normalize(cross(t,vec3(.0,0.,1.))), y=cross(t,x);
  float twist=a*2.+time*.29+.27*sin(a*3.+time);
  vec2 axes=vec2(.191,.096)+weights.y*vec2(.07,-.04)+weights.w*vec2(.125,.22);
  vec2 direction=vec2(cos(b),sin(b));
  vec2 p=rot(twist)*(axes*direction);
  vec2 n=rot(twist)*(direction/axes);
  vec3 pos=c+x*p.x+y*p.y;
  vec3 nor=normalize(x*n.x+y*n.y);
  mat2 pitch=rot(.28+tilt.y*.7+.21*sin(time*.45)+weights.w*.24);
  mat2 yaw=rot(.31*sin(time*.34)+tilt.x*.94);
  mat2 roll=rot(-.26+.14*cos(time*.32)+.28*weights.z);
  pos.yz=pitch*pos.yz; nor.yz=pitch*nor.yz;
  pos.xz=yaw*pos.xz; nor.xz=yaw*nor.xz;
  pos.xy=roll*pos.xy; nor.xy=roll*nor.xy;
  surface=uv;normal=nor;position=pos;
  pos*=1.+.026*kick;
  float lens=1.-.145*pos.z;
  gl_Position=vec4(pos.xy*aspect*.84,-pos.z*.46,lens);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 normal,position;
in vec2 surface;
uniform float time, kick, finish;
uniform bool threads;
uniform vec4 weights;
out vec4 color;
float line(float phase,float width) {
  float d=abs(fract(phase+.5)-.5);
  float aa=clamp(fwidth(phase)*.55,.001,.45);
  return 1.-smoothstep(width-aa,width+aa,d);
}
void main() {
  vec3 v=normalize(vec3(0.,0.,5.6)-position);
  vec3 n=normalize(normal);
  vec3 r=reflect(-v,n);
  float f=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 ice=mix(vec3(.47,.96,.89),vec3(.39,.68,1.),weights.z+.45*weights.w);
  vec3 shell=mix(ice,vec3(.95,.62,.35),clamp(finish,0.,1.));
  ice=mix(shell,vec3(.62,.54,.93),clamp(finish-1.,0.,1.));
  if (threads) {
    float trail=pow(max(0.,cos(surface.x*15.+surface.y*.36-time*2.9)),18.);
    float edge=smoothstep(.0,.17,surface.x)*(1.-smoothstep(.83,1.,surface.x));
    float glow=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));
    color=vec4(mix(ice,vec3(1.),.38*trail),glow*edge*(.34+.65*trail));
    return;
  }
  float band=surface.x*86.+sin(6.283*surface.y)*.45;
  float ribs=line(band,.109);
  float groove=line(surface.y*12.,.046);
  float key=exp(-19.*abs(r.y-.51+.29*r.x));
  float edge=smoothstep(.81,.985,abs(r.x));
  float sheen=pow(max(0.,dot(r,normalize(vec3(.5,.8,.42)))),8.);
  float secondary=exp(-30.*abs(r.y+.48+.12*r.z));
  float travelling=line(surface.x-time*.072,.012);
  float diffuse=.09+.26*max(0.,dot(n,normalize(vec3(-.25,.84,.35))));
  vec3 c=ice*(diffuse+.43*sheen+.65*edge+.41*f+.5*secondary);
  c+=vec3(.8,1.,1.)*key*1.08+ice*(.085+.28*travelling)*groove;
  c*=1.-ribs*.24;
  float sweep=exp(-19.*abs(r.y-.15+.37*r.z+.14*sin(time*.8)));
  c+=mix(ice,vec3(.95,.98,1.),.74)*sweep*(.53+.8*kick);
  c+=ice*kick*(.08+.39*f+.36*travelling);
  c+=mix(ice.bgr,vec3(.46,.22,.75),clamp(finish,0.,1.))*pow(1.-abs(n.z),3.)*.28;
  float carrier=pow(max(0.,cos(surface.x*37.699-time*2.2+sin(surface.y*6.283))),16.);
  c+=ice*(travelling*(.12+ribs*.65)+carrier*(.18+groove*.84+ribs*.7));
  c*=smoothstep(-1.3,.52,position.z)*.76+.31;
  c+=.07*vec3(.03,.38,.55);
  color=vec4(pow(c,vec3(.83)),1.);
}`;
export function sculpture(canvas) {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if(!gl) return null;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const lite=!!navigator.connection?.saveData || matchMedia("(pointer:coarse)").matches;
  const modes=["chat","build","automate","scan"];
  const weights=new Float32Array([1,0,0,0]);
  let target=0, frame=0, previous=0, clock=2.1, active=true, near=true;
  let x=0,y=0,tx=0,ty=0,program,locations,triangles,canvasRatio;
  function setup(){
    program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error("Ribbon failed to link");
    gl.useProgram(program);
    const rows=lite?212:336,sides=lite?20:32;
    const verts=[],indices=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
      verts.push(i/rows,j/sides);
      if(i<rows&&j<sides){
        const k=i*(sides+1)+j,l=k+sides+1;
        indices.push(k,l,k+1,k+1,l,l+1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    triangles=indices.length;
    locations=Object.fromEntries(["threads","time","weights","aspect","tilt","finish","kick"].map(k=>[k,gl.getUniformLocation(program,k)]));
  }
  setup();
  const button=document.getElementById("finish");
  const finishes=["Glacier","Copper","Iris"];
  let finish=0,display=0,timer;
  if(button){
    button.hidden=false;
    button.addEventListener("click",()=>{
      finish=(finish+1)%finishes.length;
      const name=finishes[finish];
      document.body.dataset.finish=name.toLowerCase();
      button.querySelector("span").textContent=name;
      button.setAttribute("aria-label","Change sculpture finish · "+name);
      button.toggleAttribute("data-show",true);
      clearTimeout(timer);
      timer=setTimeout(()=>{button.removeAttribute("data-show");button.querySelector("span").textContent="";},1450);
      wake();
    });
  }
  function draw(now){
    frame=0;
    if(document.hidden||!active||!near||document.querySelector("#modal[open]")||gl.isContextLost()||!canvasRatio)return;
    const still=reduced.matches||navigator.connection?.saveData;
    const moving = !still && !document.documentElement.hasAttribute("data-flight");
    if(moving)frame=requestAnimationFrame(draw);
    if(moving&&now-previous<1000/(lite?24:32)-1)return;
    const dt=Math.min(.09,Math.max(0,(now-previous)/1000));
    previous=now;
    if(!still)clock+=dt;
    const k=still?1:1-Math.exp(-dt*5.5);
    for(let i=0;i<4;i++)weights[i]+=((i===target?1:0)-weights[i])*k;
    x+=(tx-x)*k;y+=(ty-y)*k;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(locations.aspect,Math.min(1,1/canvasRatio),Math.min(1,canvasRatio));
    gl.uniform2f(locations.tilt,still?0:x,still?0:y);
    display+=(finish-display)*k;
    gl.uniform1f(locations.kick,still?0:(window.StilledevMusic?.pulse()||0));
    gl.uniform1f(locations.finish,display);
    gl.uniform1f(locations.time,clock);
    gl.uniform4fv(locations.weights,weights);
    gl.uniform1i(locations.threads,0);
    gl.drawElements(gl.TRIANGLES,triangles,gl.UNSIGNED_SHORT,0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1i(locations.threads,1);
    gl.drawArrays(gl.POINTS,lite?560:0,112*(lite?18:28));
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  function wake(){
    cancelAnimationFrame(frame);previous=0;frame=requestAnimationFrame(draw);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(devicePixelRatio,lite?1.5:2,Math.sqrt((lite?285000:660000)/(w*h)));
    canvasRatio=w/h;
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    wake();
  }
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame)});
  canvas.addEventListener("webglcontextrestored",()=>{setup();resize()});
  const modal=document.getElementById("modal");
  const observer = new MutationObserver(wake);
  if (modal) observer.observe(modal,{attributes:true,attributeFilter:["open"]});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-flight"]});
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{near=entry.isIntersecting;wake()}).observe(canvas);
  document.addEventListener("visibilitychange",wake);
  reduced.addEventListener("change",wake);
  window.addEventListener("pointermove",e=>{
    if(!active||reduced.matches)return;
    tx=e.clientX/innerWidth-.5;ty=e.clientY/innerHeight-.5;
  },{passive:true});
  resize();
  return (mode,running)=>{
    target=Math.max(0,modes.indexOf(mode));active=running;
    if(!running)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    wake();
  };
}
