uniform float uFin,uKick;
varying vec2 vUv;
uniform float uMeteor;
uniform float uClock, uRatio, uHarbour, uBeacon;
uniform vec2 uCursor;
uniform vec4 uSun, uAir;
float salt(vec2 p);
float clouds(vec2 p){
    vec2 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(salt(i),salt(i+vec2(1,0)),u.x),
        mix(salt(i+vec2(0,1)),salt(i+1.),u.x),u.y);
}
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
// The seven lights of the Plough share the sky plane and cursor parallax.
// Use distances in sky space so the hairlines stay one pixel wide.
float pairLight(vec2 p, vec2 a, vec2 b, float aa) {
    vec2 d=b-a;
    vec2 q=p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.);
    return .28*cut(length(q)-.00046,aa)+cut(length(p-a)-.0018,aa)
        + .42*exp(-length(p-a)*275.);
}
void main() {
    float t = uClock * .33;
    vec2 p = (vUv-.5)*vec2(uRatio,1.);
    vec2 sky = p + .045*uCursor;
    // One subtle star layer instead of two full-screen noise layers.
    float stars = dust(sky*19.,t*4.);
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
    col += vec3(.08,.38,.49)*(bezel*.52+ticks*.88)*(1.+uKick);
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
    col += (.54+.16*uKick+.46*sin(x*4.+t*.35))*(vec3(.06,.48,.41)*glow + vec3(.13,.18,.46)*farGlow);
    // Folds of emissive light around a crescent above the desk.
    float striation = .5+.5*cos(150.*x + 4.*sin(18.*x+.5*t));
    float fold = h+.076*cos(x*9.+t*.67);
    col += vec3(.075,.29,.26)*exp(-abs(fold)*15.)*(.46+.54*striation);
    vec2 moon=sky-(uRatio < .94 ? vec2(-.34*uRatio,.39) : vec2(-.18*uRatio,.308));
    float pix = max(fwidth(sky.y),.00065);
    float lit=cut(length(moon)-.027,pix)*(1.-cut(length(moon-vec2(.011,.007))-.025,pix));
    col+=vec3(.64,.96,.96)*(1.-smoothstep(.0,.8,uHarbour))*(lit+.17*exp(-length(moon)*16.));
    vec2 north=sky-vec2(uRatio<.94 ? -.08*uRatio : -.37*uRatio, uRatio<.94 ? .319 : .305);
    if(abs(north.x)<.139 && abs(north.y)<.085 && uHarbour<.8) {
        vec2 a=vec2(-.106,.013), b=vec2(-.068,.034), c=vec2(-.032,.029);
        vec2 d=vec2(.004,.006), e=vec2(.021,-.039), f=vec2(.078,-.041), g=vec2(.102,.017);
        float seven = pairLight(north,a,b,pix)+pairLight(north,b,c,pix)+pairLight(north,c,d,pix)
            +pairLight(north,d,e,pix)+pairLight(north,e,f,pix)+pairLight(north,f,g,pix)
            +pairLight(north,g,d,pix);
        float wave = exp(-24.*abs(north.x-.18*sin(t*1.6)));
        col += vec3(.53,.85,1.)*seven*(.77+.5*wave)*(1.-smoothstep(.0,.8,uHarbour));
    }
    float meteor = fract(t*.157);
    vec2 tail = sky - vec2(.155*uRatio-.68*meteor,.46-.38*meteor);
    float dash=exp(-abs(tail.y-.56*tail.x)*901.)*exp(-abs(tail.x)*22.)*step(0.,tail.x);
    col+=vec3(.62,.95,1.)*dash*smoothstep(.04,.18,meteor)*(1.-smoothstep(.48,.72,meteor));
    float sea = sky.y+.115;
    // The light path and its broken reflection move on the same meridian.
    float daylight=smoothstep(-.082,.14,uSun.x);
    float twilight=exp(-abs(uSun.x)*12.);
    float overcast=uAir.x;
    float west=sky.x-uRatio*(mix(-.235,.32,uHarbour)+uSun.y*.145);
    float sun=length(vec2(west,sea-.05-.395*sqrt(max(0.,uSun.x))));
    vec3 noon=mix(vec3(.74,.878,.961),vec3(.055,.399,.68),smoothstep(.0,.57,sea));
    noon=mix(noon,vec3(.49,.61,.695),.68*overcast);
    vec3 haze=vec3(1.,.51,.22)*exp(-abs(sea)*6.)*twilight;
    col+=vec3(.55,.74,.92)*stars*smoothstep(-.1,.2,sky.y);
    col=mix(col*(1.-.49*overcast),noon,daylight)+haze;
    col+=vec3(1.,.83,.56)*(.56*exp(-sun*7.)+.64*exp(-sun*24.)+
        .93*cut(sun-.041,pix))*smoothstep(-.03,.026,uSun.x);
    // Two wind-driven strata, stretched toward the horizon.
    vec2 layer=vec2(x*2.7+t*(.07+.12*uAir.w),sea*7.);
    float cloud=.61*clouds(layer)+.28*clouds(2.4*layer+t*.026)+.11*clouds(5.1*layer);
    float vapour=smoothstep(.86-overcast*.58,1.14-overcast*.58,cloud);
    vec3 mist=mix(vec3(.102,.157,.21),vec3(.99,.98,.955)-.28*overcast,daylight);
    col=mix(col,mist+haze*.42,vapour*(.35+.47*overcast));
    // Granite skerries and thin, broken reflections across the water.
    float shore = .022*sin(7.*x)+.015*sin(24.*x)+.005*cos(62.*x);
    col = mix(col,vec3(.027,.08,.109),1.-smoothstep(.016,.019,sea-shore));
    col = mix(col,vec3(.014,.044,.061),1.-smoothstep(.0,.003,sea+.65*shore));
    if(sea < 0.) {
        float rip = salt(vec2(floor(sea*570.),floor(x*4.+t*.4)));
        float glimmer = smoothstep(.54,.97,rip)*(.6+.4*sin(35.*x+t*4.+rip*26.));
        vec3 reflection = mix(vec3(.032,.21,.23),vec3(.91,.45,.21)*exp(-abs(west+.11*(rip-.5))*13.),uHarbour);
        col = vec3(.015,.039,.054)+exp(sea*7.)*(vec3(.027,.073,.105)+reflection*glimmer);
        vec3 water=vec3(.056,.241,.335)+vec3(.24,.42,.49)*exp(sea*5.);
        float caustic=exp(-abs(west+.12*(rip-.5))*11.);
        col=mix(col,water+glimmer*(.2+caustic*(1.-overcast*.6)),daylight);
        col+=vec3(.84,.46,.24)*twilight*glimmer*caustic;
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
        vec3 honey=vec3(1.,.72,.34)*(1.-.82*daylight);
        col+=uHarbour*honey*(beam*.32*smoothstep(.0,.32,angle)*exp(-abs(headland)*8.)+
           (.14+uBeacon)*exp(-length(light)*74.)+(1.1+uBeacon)*cut(length(light)-.004,pix));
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
    if(uFin>=0.) {
        // Curved dorsal, submerged shadow and a widening wake. Position
        // relative to the shore so the dorsal breaks the moving waterline.
        vec2 q=vec2((vUv.x-mix(-.24,1.24,uFin))*uRatio,sea+.050+.003*sin(uFin*27.));
        float w=min(1.,uRatio*1.72);
        q/=w;
        float h=clamp(q.y/.067,0.,1.);
        float left=-.032+.047*h-.06*h*h;
        float right=.048-.093*pow(h,1.32);
        float blade=cut(max(max(left-q.x,q.x-right),max(-q.y,q.y-.067)),pix);
        float shadow=exp(-abs(q.y+.003)*137.-abs(q.x)*16.);
        float foam=exp(-abs(q.y+.008+.09*q.x)*390.)*exp(-abs(q.x)*8.);
        col=mix(col,vec3(.008,.025,.048),shadow*.87);
        col=mix(col,vec3(.016,.043,.066)+vec3(.18,.28,.31)*smoothstep(right-.009,right,q.x),blade);
        col+=vec3(.47,.86,.92)*foam*(.5+.45*sin(263.*q.x-4.*t));
    }
    // A brass signal from the schooner, reflected in the same sea.
    if (uMeteor>=0.0 && uHarbour>.01) {
        for(int i=0;i<5;i++){
            float id=float(i);
            float a=clamp((uMeteor-.63*id)*.6,0.,1.);
            float pulse=sin(3.14159265*a);
            vec2 head=vec2(.98-.84*a,.82-.26*a+.069*sin(4.3*id));
            vec2 trail=(vUv-head)*vec2(uRatio,1.);
            float side=trail.y-trail.x*.31/uRatio;
            float tail=exp(-430.*abs(side)-12.*abs(trail.x))*smoothstep(-.003,.002,trail.x);
            vec3 tint=mix(vec3(.58,.93,1.),vec3(1.,.67,.31),mod(id,2.));
            col+=pulse*tint*(.74*tail+1.6*exp(-190.*length(trail)));
            if (sea<0.) col+=pulse*.37*tint*exp(-32.*abs(trail.x+.02*sin(610.*sea+id)));
        }
    }
    // Weather still affects cloud cover and lighting, without a screen-wide precipitation layer.
    // Preserve white-on-dark type along the reading edge.
    float textMask=uRatio<.94 ? smoothstep(.44,.82,vUv.y) : 1.-smoothstep(.18,.56,vUv.x);
    col*=1.-.66*daylight*textMask;
    col *= 1.-.41*smoothstep(.15,.72,length(vUv-.5));
#endif
    gl_FragColor = vec4(col+(salt(gl_FragCoord.xy)-.5)*.009,1.);
}
