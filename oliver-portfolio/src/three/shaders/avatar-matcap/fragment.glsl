#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uMatcap;
uniform sampler2D uShirtMatcap;
uniform float uWhiteShirt;
uniform float uCloth;
uniform vec3 uClothTop;
uniform vec3 uClothBottom;
uniform sampler2D uShirtPrint;
uniform float uPrintStrength;
uniform vec4 uPrintBox;
varying float vRestHeight;
varying vec3 vRestPosition;
varying vec3 vRestNormal;

varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying vec3 vNormal;

void main() {
    vec3 viewDir = normalize(-vViewPosition);

    vec3 x = normalize(vec3(viewDir.z, 0.0, -viewDir.x));
    vec3 y = cross(viewDir, x);
    vec2 uv = vec2(dot(x, vNormal), dot(y, vNormal)) * 0.495 + 0.5;

    // In bind space the folded hem and waistband overlap vertically.
    // A flat Y cutoff split the back panel and bled onto the trousers.
    float shirtMask = uWhiteShirt * step(3.5, vRestHeight);

    vec3 matcapColor = mix(texture2D(uMatcap, uv).rgb, texture2D(uShirtMatcap, uv).rgb, shirtMask);

    float lum = clamp(dot(matcapColor, vec3(0.299, 0.587, 0.114)), 0.0, 1.4);

    if (uCloth > 0.5) {
        // Keep the matcap's shading, swap the colour for a real garment colour.
        vec3 cloth = mix(uClothBottom, uClothTop, shirtMask);
        matcapColor = cloth * (0.25 + 0.8 * lum);
    }

    if (uPrintStrength > 0.5) {
        vec2 p = (vRestPosition.xy - uPrintBox.xy)/uPrintBox.zw;
        // Project in the torso's rest frame. Normals flip at folds and seams.
        float chest = step(vRestPosition.z, .34 + .45*(vRestHeight-4.25));
        vec2 panel=vec2(mix(1.+p.x,1.-p.x,chest)*.5,p.y);
        float inside = step(0.,min(p.x,p.y))*step(max(p.x,p.y),1.);
        float facing = 1.-smoothstep(.28,.35,abs(vRestPosition.x-.51));
        vec4 artwork=texture2D(uShirtPrint,panel);
        float edge=abs(vRestPosition.x-.515);
        float vNeck=abs(vRestHeight-(4.82+.58*edge*chest+.081*(1.-chest)));
        float collar=(1.-smoothstep(.022,.035,vNeck))*(1.-smoothstep(.18,.28,edge));
        float piping=smoothstep(.314,.321,edge)*(1.-smoothstep(.349,.357,edge));
        float shoulder=piping*smoothstep(4.83,4.85,vRestHeight);
        float cuff = smoothstep(.84,.854,edge)*(1.-smoothstep(.932,.948,edge));
        float jacquard=1.-.03*(.5+.5*cos(68.*edge+1.3*sin(vRestHeight*15.)))*shirtMask;
        float pipingTrim = smoothstep(.89,.895,edge)*(1.-smoothstep(.905,.912,edge));
        matcapColor*=jacquard;
        matcapColor=mix(matcapColor,vec3(.003,.051,.23)*(.4+.9*lum),max(max(collar,shoulder),cuff-pipingTrim)*shirtMask);
        matcapColor=mix(matcapColor,artwork.rgb*(.43+.75*lum),artwork.a*inside*facing*shirtMask);
    }

    float progress = getProgress();

    float rim = pow(1.-clamp(abs(dot(normalize(vNormal),viewDir)),0.,1.),3.)*.55;
    matcapColor += rim*mix(vec3(.13,.42,.49),vec3(.48,.27,.11),smoothstep(-.4,.7,vNormal.x));
    matcapColor = applyAmbient(matcapColor);

    // Keep an underpainting on the real skeleton when the additive pass
    // crosses a depth edge or the camera moves between scan frames.
    float scan = .5+.5*cos(vModelProgress*480.0);
    vec3 plate = vec3(.016,.35,.47)*(.66+.34*scan)+.28*matcapColor;
    gl_FragColor = vec4(mix(plate,matcapColor,progress),mix(.46,1.,progress));
}
