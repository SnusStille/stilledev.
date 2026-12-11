#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;

varying vec2 vUv;
varying vec3 vLocal;
varying float vHairLock;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    float side = clamp((vLocal.x - 0.507) / 0.7, -1.0, 1.0);
    float temple = smoothstep(0.45, 0.87, abs(side));
    float face = 1.0 - smoothstep(0.50, 1.22, vLocal.z);
    float aboveEar = 1.0 - smoothstep(0.02, 0.28, abs(vLocal.z - (0.887 - 0.08 * side)));
    // Wrap the taper around the nape, but keep the skin and the ears clear.
    float nape = 5.14 + 0.055 * abs(side) + 0.13 * temple * aboveEar;
    float fringe = 5.97 + 0.06 * sin(side * 3.4 + 0.35) - 0.10 * temple;
    float hairline = mix(nape, fringe, face);
    float hairMask = smoothstep(hairline - 0.065, hairline + 0.046, vLocal.y);

    vec3 earCenter = side < 0.0 ? vec3(-0.122, 5.46, 0.89) : vec3(1.115, 5.48, 0.73);
    vec3 earDistance = (vLocal - earCenter) / vec3(0.107, 0.137, 0.157);
    float ear = 1.0 - smoothstep(0.70, 1.12, length(earDistance));
    // The exported mask covers the sculpted fringe, including its underside.
    hairMask = max(hairMask * (1.0 - ear), vHairLock);

    // One hair colour, brown. Earlier versions added a warm sheen term that read
    // as blond highlights, brightest along the lower ends, which made the hair
    // look two-toned. Strand separation is now carried by luminance only: the
    // base brown is scaled, never tinted, so every strand stays the same hue
    // from the crown to the tips.
    float shading = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float flow = 0.5 + 0.5 * sin((vLocal.z + side * 0.31 + vLocal.y * 0.34 + 0.045 * sin(side * 4.0)) * 49.0);
    float strand = mix(0.93, 1.07, flow);
    vec3 hair = vec3(0.166, 0.104, 0.077) * (0.68 + 0.64 * shading) * strand;
    vec3 skin = tex.rgb * vec3(1.0, 0.97, 0.94);
    tex.rgb = mix(skin, hair, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
