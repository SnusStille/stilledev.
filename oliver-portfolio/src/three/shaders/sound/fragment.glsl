varying vec2 vUv;
uniform float uClock, uRatio, uHarbour;
uniform vec2 uCursor;
float salt(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    q += dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
}
float dust(vec2 p, float t) {
    vec2 cell = floor(p);
    float n = salt(cell);
    vec2 local = fract(p) - .16 - .68*vec2(salt(cell+1.),salt(cell+7.));
    float size = .016 + n*.029;
    return smoothstep(.93,.99,n) * (1.-smoothstep(.0,size,length(local))) * (.63+.36*sin(t+117.*n));
}
void main() {
    float t = uClock * .33;
    vec2 p = (vUv-.5)*vec2(uRatio,1.);
    vec2 sky = p + .045*uCursor;
    float stars = dust(sky*19.,t*4.)+.64*dust((p+.02*uCursor)*29.,t*2.);
#if SCANNER
    // A survey instrument behind the hologram, calibrated to the shorter axis.
    vec2 dial = (p-.012*uCursor)/min(1.,uRatio);
    float r = length(dial);
    float a = atan(dial.y,dial.x+.0001);
    float arc = fract((a-t*.68)/6.2831853);
    float aa = max(fwidth(r),.0008);
    float ring = 1.-smoothstep(.0,aa*1.6,abs(r-.414));
    float hatch = smoothstep(.97,.997,cos(120.*a)) * smoothstep(.412,.417,r)*(1.-smoothstep(.43,.434,r));
    float pulse = exp(-65.*abs(r-.66*fract(t*.39))) * (1.-smoothstep(.32,.68,r));
    vec3 col = vec3(.012,.036,.091)+vec3(.0,.16,.28)*exp(-r*r*5.);
    col += vec3(.17,.79,.96)*(ring+hatch)*(.21+.74*pow(arc,9.));
    col += vec3(0.,.42,.51)*(.17*pulse+.23*pow(arc,22.)*smoothstep(.13,.41,r)*(1.-step(.414,r)));
    col += vec3(.19,.62,.7)*stars;
#else
    // Two banks of moving boreal curtains. Vertical filaments keep the
    // silhouette sharp on the lower fold. A low sun takes over on exit.
    float x = sky.x;
    float h = sky.y-.22-.076*sin(x*5.+t*.6)-.09*sin(2.4*x-t*.48)-.014*cos(x*14.+t);
    float silk = .74+.16*sin(56.*x+sin(11.*x+t)*4.+t)+.09*sin(132.*x-t);
    float glow = exp(-abs(h)*(h<0.?29.:7.))*silk;
    float farGlow = exp(-16.*abs(sky.y-.31+.15*sin(x*3.1+t*.45)));
    vec3 col = vec3(.016,.039,.061)+vec3(.018,.074,.11)*exp(-abs(p.y)*4.);
    col += (.54+.46*sin(x*4.+t*.35))*(vec3(.06,.48,.41)*glow + vec3(.13,.18,.46)*farGlow);
    float sea = sky.y+.115;
    float west = (vUv.x-.82)*uRatio+.027*uCursor.x;
    float sun = length(vec2(west,sea-.083));
    vec3 dusk = vec3(.027,.061,.099)+vec3(.08,.14,.19)*exp(-abs(sea)*4.);
    dusk += vec3(.78,.32,.13)*exp(-sun*6.)+vec3(.46,.51,.39)*(1.-smoothstep(.041,.043,sun));
    col = mix(col,dusk,uHarbour);
    col += vec3(.55,.74,.92)*stars*smoothstep(-.1,.2,sky.y);
    // Granite skerries and thin, broken reflections across the water.
    float shore = .022*sin(7.*x)+.015*sin(24.*x)+.005*cos(62.*x);
    col = mix(col,vec3(.027,.08,.109),1.-smoothstep(.016,.019,sea-shore));
    col = mix(col,vec3(.014,.044,.061),1.-smoothstep(.0,.003,sea+.65*shore));
    if(sea < 0.) {
        float rip = salt(vec2(floor(sea*570.),floor(x*4.+t*.4)));
        float glimmer = smoothstep(.54,.97,rip)*(.6+.4*sin(35.*x+t*4.+rip*26.));
        vec3 reflection = mix(vec3(.032,.21,.23),vec3(.91,.45,.21)*exp(-abs(west+.11*(rip-.5))*13.),uHarbour);
        col = vec3(.015,.039,.054)+exp(sea*7.)*(vec3(.027,.073,.105)+reflection*glimmer);
    }
    col *= 1.-.41*smoothstep(.15,.72,length(vUv-.5));
#endif
    gl_FragColor = vec4(col+(salt(gl_FragCoord.xy)-.5)*.009,1.);
}
