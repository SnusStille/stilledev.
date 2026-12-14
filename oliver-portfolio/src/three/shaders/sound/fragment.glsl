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
// Analytic harbour lights, projected onto the rippled water below.
float cut(float d, float aa) { return 1.-smoothstep(-aa,aa,d); }
float hull(vec2 q,float aa) {
    float keel = max(abs(q.y+.004)-.003,abs(q.x)-.021-q.y*.7);
    float jib = max(max(q.x+.021-q.y*.45,-q.x-.003),max(-q.y,q.y-.038));
    float sail = max(max(-q.x-.001,q.x-.019+.39*q.y),max(-q.y,q.y-.05));
    return cut(min(keel,min(jib,sail)),aa);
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
    // A rotating vernier and the refracted edge of the scan viewport.
    float bezel=1.-smoothstep(0.,aa*1.6,abs(r-.456));
    float ticks=step(.73,cos(48.*a+t))*(1.-smoothstep(.001,.005,abs(r-.45)));
    float head=length(dial-.414*vec2(cos(.68*t),sin(.68*t)));
    col += vec3(.08,.38,.49)*(bezel*.52+ticks*.88);
    col += vec3(.56,1.,.81)*exp(-head*85.);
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
    // Folds of emissive light around a crescent above the desk.
    float striation = .5+.5*cos(150.*x + 4.*sin(18.*x+.5*t));
    float fold = h+.076*cos(x*9.+t*.67);
    col += vec3(.075,.29,.26)*exp(-abs(fold)*15.)*(.46+.54*striation);
    vec2 moon=sky-(uRatio < .94 ? vec2(-.34*uRatio,.39) : vec2(-.18*uRatio,.308));
    float pix = max(fwidth(sky.y),.00065);
    float lit=cut(length(moon)-.027,pix)*(1.-cut(length(moon-vec2(.011,.007))-.025,pix));
    col+=vec3(.64,.96,.96)*(1.-smoothstep(.0,.8,uHarbour))*(lit+.17*exp(-length(moon)*16.));
    float meteor = fract(t*.157);
    vec2 tail = sky - vec2(.155*uRatio-.68*meteor,.46-.38*meteor);
    float dash=exp(-abs(tail.y-.56*tail.x)*901.)*exp(-abs(tail.x)*22.)*step(0.,tail.x);
    col+=vec3(.62,.95,1.)*dash*smoothstep(.04,.18,meteor)*(1.-smoothstep(.48,.72,meteor));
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
    if (uHarbour>.002) {
        float headland=(vUv.x-.178)*uRatio+.027*uCursor.x;
        vec2 light=vec2(headland,sea-.056);
        float pier=max(abs(headland)-.009+.066*sea,sea-.053);
        float cabin=max(abs(headland)-.009,abs(light.y)-.004);
        float cap=max(abs(headland)+1.4*light.y-.018,abs(light.y-.009)-.003);
        float tower=cut(min(min(pier,cabin),cap),pix)*smoothstep(.005,.017,sea);
        col=mix(col,vec3(.027,.047,.061),tower*uHarbour);
        float angle=sin(t*1.2);
        float beam=exp(-abs(light.y-.08*abs(light.x)*angle)/(abs(light.x)*.052+.001));
        vec3 honey=vec3(1.,.72,.34);
        col+=uHarbour*honey*(beam*.32*smoothstep(.0,.32,angle)*exp(-abs(headland)*8.)+
           .77*exp(-length(light)*120.)+1.6*cut(length(light)-.003,pix));
        if (sea<0.) {
            // Perspective compression toward the horizon, with finer
            // highlights at longer distances and broad crests close by.
            float depth=1./(.052-sea);
            float wave=.54*sin(depth*22.+x*13.+t*2.)+.26*sin(depth*39.-x*25.-t*3.)+.2*sin(depth*12.+x*37.+t);
            float broken=smoothstep(.32,.79,wave);
            float streak=exp(-abs(west+.045*wave)*11.)+.57*exp(-abs(headland+.02*wave)*24.);
            col+=uHarbour*(honey*streak*.56+vec3(.024,.068,.096))*broken*exp(sea*5.);
        }
        vec2 boat=vec2((vUv.x-.275)*uRatio-.061*sin(.42*t),sea+.039+.0016*sin(t*4.));
        float sail=hull(boat,pix);
        col=mix(col,mix(vec3(.04,.06,.10),vec3(.94,.72,.52),smoothstep(-.002,.007,boat.y)),sail*uHarbour);
    }
    col *= 1.-.41*smoothstep(.15,.72,length(vUv-.5));
#endif
    gl_FragColor = vec4(col+(salt(gl_FragCoord.xy)-.5)*.009,1.);
}
