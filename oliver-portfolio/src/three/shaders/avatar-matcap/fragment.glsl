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
    vec3 viewDir = normalize(vViewPosition);

    vec3 x = normalize(vec3(viewDir.z, 0.0, -viewDir.x));
    vec3 y = cross(viewDir, x);
    vec2 uv = vec2(dot(x, vNormal), dot(y, vNormal)) * 0.495 + 0.5;

    float shirtMask = uWhiteShirt * smoothstep(4.0, 4.08, vRestHeight);

    vec3 matcapColor = mix(texture2D(uMatcap, uv).rgb, texture2D(uShirtMatcap, uv).rgb, shirtMask);

    float lum = clamp(dot(matcapColor, vec3(0.299, 0.587, 0.114)), 0.0, 1.4);

    if (uCloth > 0.5) {
        // Keep the matcap's shading, swap the colour for a real garment colour.
        vec3 cloth = mix(uClothBottom, uClothTop, shirtMask);
        matcapColor = cloth * (0.25 + 0.8 * lum);
    }

    if (uPrintStrength > 0.5) {
        // Chest print, projected in bind space so it follows the skinned shirt.
        vec2 puv = (vRestPosition.xy - uPrintBox.xy) / uPrintBox.zw;
        float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
        float facing = smoothstep(0.05, 0.55, -vRestNormal.z);
        vec4 print = texture2D(uShirtPrint, vec2(1.0 - puv.x, puv.y));
        float placket = abs(vRestPosition.x - 0.51);
        float collar = abs(vRestPosition.y - (4.78 + 0.68 * placket));
        float fold = (1.0 - smoothstep(0.010, 0.028, collar)) * (1.0 - smoothstep(0.17, 0.23, placket));
        float seam = (1.0 - smoothstep(0.008, 0.017, abs(placket - 0.034))) * step(vRestPosition.y, 4.78);
        vec2 buttonUV = vec2(placket, mod(vRestPosition.y - 4.08, 0.18) - 0.09);
        float button = (1.0 - smoothstep(0.016, 0.024, length(buttonUV))) * step(vRestPosition.y, 4.78);
        matcapColor *= 1.0 - (0.19 * fold + 0.09 * seam + 0.32 * button) * facing * shirtMask;
        float mask = print.a * inside * facing * shirtMask;
        matcapColor = mix(matcapColor, print.rgb * (0.5 + 0.7 * lum), mask);
    }

    float progress = getProgress();

    float rim = pow(1.-clamp(abs(dot(normalize(vNormal),viewDir)),0.,1.),3.);
    matcapColor += rim*mix(vec3(.13,.42,.49),vec3(.48,.27,.11),smoothstep(-.4,.7,vNormal.x));
    matcapColor = applyAmbient(matcapColor);

    // Keep an underpainting on the real skeleton when the additive pass
    // crosses a depth edge or the camera moves between scan frames.
    float scan = .5+.5*cos(vModelProgress*480.0);
    vec3 plate = vec3(.016,.35,.47)*(.66+.34*scan)+.28*matcapColor;
    gl_FragColor = vec4(mix(plate,matcapColor,progress),mix(.46,1.,progress));
}
