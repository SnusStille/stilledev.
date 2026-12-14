declare const __LANDING_LOADER__: string;

// Short-lived, resolution-capped pass. The text counter remains usable when
// the browser cannot allocate an extra context during the initial load.
export function landingShader(canvas:HTMLCanvasElement) {
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false});
  if (!gl) return;
  const program=gl.createProgram()!;
  const compile=(kind:number,source:string)=>{
    const part=gl.createShader(kind)!;
    gl.shaderSource(part,source);
    gl.compileShader(part);
    gl.attachShader(program,part);
    gl.deleteShader(part);
  };
  compile(gl.VERTEX_SHADER,`#version 300 es
    out vec2 vUv;
    void main(){
      vUv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(2.*vUv-1.,0.,1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform float time,uProgress,uVisible,uBars,uMobile;
    const float uAlpha=1.;
    const vec2 resolution=vec2(840.);
    in vec2 vUv;
    out vec4 outputColour;
    ${__LANDING_LOADER__.replaceAll("gl_FragColor","outputColour")}`);
  gl.linkProgram(program);
  const destroy=()=>{
    gl.deleteProgram(program);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn("Studio shader",gl.getProgramInfoLog(program));
    destroy();
    return;
  }
  gl.useProgram(program);
  const slot=(key:string)=>gl.getUniformLocation(program,key);
  const mobile=innerWidth<700;
  gl.uniform1f(slot("uMobile"),mobile?1:0);
  gl.uniform1f(slot("uBars"),mobile?24:20);
  const time=slot("time"),fill=slot("uProgress"),alpha=slot("uVisible");
  return { destroy, draw(t:number,p:number,v:number) {
    gl.uniform1f(time,t);
    gl.uniform1f(fill,p);
    gl.uniform1f(alpha,v);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}
