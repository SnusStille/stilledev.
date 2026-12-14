// Planed oak in the studio, salt-stained boards and brass down at the quay.
uniform vec4 sun;
varying vec3 p,n;
varying vec4 paint;
float seed(vec2 x) {
  vec3 q=fract(x.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
void main() {
  float day=smoothstep(-.082,.14,sun.x);
  float night=1.-day;
  float grain=seed(floor(p.xz*260.+p.y*95.));
  vec3 base=paint.rgb;
  if(paint.a>2.5) {
    gl_FragColor=vec4(base+vec3(.08,.14,.20),1.);
    return;
  }
  float light=.76+.23*dot(n,normalize(vec3(.4,.8,.55)));
  float warmth=0.;
  float cool=0.;
  if (paint.a>.5 && paint.a<1.5){
    vec2 pl=p.xz;
    float board=floor(pl.y/.39);
    float v=fract(pl.y/.39);
    float u=fract(pl.x/4.15+seed(vec2(board,1.)));
    float seam=min(.39*min(v,1.-v),4.15*min(u,1.-u));
    float aa=clamp(fwidth(pl.y),.002,.08);
    float fibre=v+.025*sin(8.*u+board)+.025*cos(5.1*u+4.*v);
    base*=.87+.22*seed(vec2(board,floor(pl.x/4.15)))+.036*sin(58.*fibre)+.022*cos(fibre*99.);
    base*=.45+.55*smoothstep(.002,.006+aa,seam);
    base+=.066*(1.-smoothstep(.0,.004+aa,abs(seam-.012)));
  }
#if PIER
  float dist=length(vec2(mod(p.x,3.12)-1.56,(p.z+4.55)*.34));
  warmth=.47*exp(-dist*2.7)*(.68+.32*grain);
  cool=.16+.18*exp(-abs(p.z+4.6)*.8);
  light*=.45+.52*day;
  light*=1.-.56*exp(-length(vec2(p.x,p.z*1.72))*1.74);
  light*=1.-.48*exp(-length(vec2(p.x-3.,p.z+1.4)));
#else
  // A cool window key and two overlapping tungsten pools from the pendants.
  light*=.72+.26*day;
  float lamp=length(vec2(p.z-3.86,(p.y-4.)*.52));
  warmth=.68*exp(-lamp*1.27)+.68*exp(-abs(p.y-5.8)*3.2);
  cool=.31*exp(-abs(5.-p.z)*.38);
  if(paint.a==1.){
    float mask=abs(fract((p.x+.54*p.z+sun.y*.84)/2.65)-.5);
    cool+=.26*smoothstep(.0,.08,mask)*smoothstep(-2.,4.,p.z);
    light*=.66+.34*smoothstep(.0,.8,min(p.x+2.76,4.9-p.z));
    warmth=.33*exp(-length(vec2(p.x+1.2,p.z-3.52))*.65);
  }
  if(paint.a>1.5) base+=.022*sin(201.*p.z+1.5*sin(5.*p.y));
#endif
  vec3 c=base*light*mix(vec3(.66,.75,.9),vec3(.97,.92,.89),day);
  c+=vec3(.98,.48,.15)*warmth*(.55+.45*night);
  c+=vec3(.095,.33,.51)*cool;
  gl_FragColor=vec4(c+.021*(grain-.5),1.);
}
