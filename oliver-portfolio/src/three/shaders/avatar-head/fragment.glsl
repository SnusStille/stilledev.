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

    // The hairline is not one smooth curve. A centre parting means the fringe
    // sits lower at the temples and lifts in the middle, so the curve is built
    // from the parting outwards rather than from one fringeline across.
    //
    // parted: 0 at the middle of the forehead, rising to 1 at the temples.
    // Multiplying by the temple term keeps the parting from affecting the nape.
    float centre = 1.0 - smoothstep(0.0, 0.62, abs(side));
    float parted = centre * face * (1.0 - temple);

    // Wrap the taper around the nape, but keep the skin and the ears clear.
    float nape = 5.14 + 0.055 * abs(side) + 0.13 * temple * aboveEar;
    float fringe = 5.97 + 0.06 * sin(side * 3.4 + 0.35) - 0.10 * temple;
    // Lift the fringe over the parting so the hair sweeps away from a centre
    // line instead of lying flat across the forehead.
    fringe += 0.085 * parted;
    float hairline = mix(nape, fringe, face);

    // A softer lower edge reads as hair rather than paint. The upper edge stays
    // tight so the fringe keeps its shape.
    float hairMask = smoothstep(hairline - 0.055, hairline + 0.052, vLocal.y);

    vec3 earCenter = side < 0.0 ? vec3(-0.122, 5.46, 0.89) : vec3(1.115, 5.48, 0.73);
    vec3 earDistance = (vLocal - earCenter) / vec3(0.107, 0.137, 0.157);
    float ear = 1.0 - smoothstep(0.70, 1.12, length(earDistance));
    // The exported mask covers the sculpted fringe, including its underside.
    hairMask = max(hairMask * (1.0 - ear), vHairLock);

    // Dark brown, and only dark brown.
    //
    // The old version multiplied the base colour by the luminance of the skin
    // texture, which ran the hair from #1f130e to #372319 depending on what
    // happened to be underneath. Near the silhouette edge that let the skin
    // tint brighten the hair by a third, and those bands read as blond streaks.
    // Shading now comes from the surface normal instead, so the hair has form
    // without ever borrowing the skin's colour. The range is narrow on purpose:
    // about #1d1109 at the darkest to #3a241a at the crown.
    float form = clamp(dot(normalize(vLocal - vec3(0.5, 5.9, 0.6)), normalize(vec3(0.25, 0.55, 0.72))), 0.0, 1.0);
    vec3 hair = mix(vec3(0.113, 0.066, 0.041), vec3(0.227, 0.141, 0.102), 0.35 + 0.55 * form);

    // The single tone must not pick up the skin's warmth at the edge either.
    vec3 skin = tex.rgb * vec3(1.0, 0.97, 0.94);
    tex.rgb = mix(skin, hair, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
