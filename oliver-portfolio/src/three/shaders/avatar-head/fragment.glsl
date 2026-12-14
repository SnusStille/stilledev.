#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;

varying vec2 vUv;
varying vec3 vLocal;
varying float vHairLock;

// Everything below is measured from the head mesh in avatar.glb, not guessed.
//   head vertex bounds   X -0.19 .. 1.21   Y 4.99 .. 6.33   Z 0.27 .. 1.58
//   600 vertices carry _HAIRLOCK = 255   X 0.08 .. 1.18   Y 5.75 .. 6.33
//   median hair X 0.61, crown top Y 6.33
const float HEAD_CENTRE_X = 0.625;
const float HAIR_RADIUS = 0.55;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    // -1 at the left ear, 0 at the midline, +1 at the right ear.
    float side = clamp((vLocal.x - HEAD_CENTRE_X) / HAIR_RADIUS, -1.0, 1.0);
    float absSide = abs(side);

    // 0 on the face, 1 at the back of the skull. The skull is deepest at the
    // back, which is where the hairline needs to sit lowest.
    float back = smoothstep(0.92, 1.32, vLocal.z);
    float front = 1.0 - smoothstep(0.52, 1.02, vLocal.z);
    float temple = smoothstep(0.42, 0.82, absSide);

    // The sculpted fringe in the mesh carries the front shape, so the cap's
    // front hairline sits above it and only closes the crown. At the back and
    // sides — where the exported hair geometry stops — it drops to the nape.
    float hairlineY = mix(5.56, 6.00, front) - 0.09 * temple * front;
    float cap = smoothstep(hairlineY - 0.05, hairlineY + 0.06, vLocal.y);

    // Keep the ears clear. The sculpted hair mask is also removed around them.
    vec3 earCenter = side < 0.0 ? vec3(-0.122, 5.46, 0.89) : vec3(1.115, 5.48, 0.73);
    vec3 earDistance = (vLocal - earCenter) / vec3(0.107, 0.137, 0.157);
    float ear = 1.0 - smoothstep(0.70, 1.12, length(earDistance));
    cap *= 1.0 - ear;

    // The mesh already contains the fringe and the crown. Adding it on top of
    // the cap is what makes the hairline follow the sculpt instead of a band
    // painted straight across the forehead.
    float sculpted = smoothstep(0.12, 0.62, vHairLock);
    float hairMask = max(cap, sculpted * (1.0 - ear));
    hairMask = smoothstep(0.02, 0.14, hairMask);

    // Soft form shading from the surface normal: a soft light from above and
    // slightly in front of the head, never skin colour bleeding into the hair.
    float light = clamp(0.55 + 0.45 * (vLocal.y - 5.75) / 0.58, 0.0, 1.0);

    // A chestnut side part with curved locks and finer honey highlights.
    float sweep=vLocal.y+.21*side*side-.16*side+.22*vLocal.z+.026*sin(side*9.+vLocal.z*4.);
    float lock = sin(39.0 * sweep + 0.55 * sin(side * 8.0));
    float strand = sin(196.0 * sweep + 1.7 * lock);
    float part = exp(-pow(abs(vLocal.x - 0.88 + 0.1 * (vLocal.z - 0.6)) * 20.0, 2.0));
    float gloss = pow(max(0.0, lock * 0.5 + 0.5), 4.0);
    vec3 hair = mix(vec3(0.11, 0.061, 0.042), vec3(0.34, 0.216, 0.145), light);
    hair *= 0.98 + 0.085 * lock + 0.048 * strand;
    hair += vec3(0.123, 0.091, 0.062) * gloss * light;
    hair *= 1.0 - 0.4 * part * smoothstep(5.93, 6.18, vLocal.y);

    float fade=smoothstep(5.45,5.92,vLocal.y);
    hair=mix(hair*.52+vec3(.097,.058,.031),hair,fade);
    vec3 skin = tex.rgb * vec3(1.0, 0.97, 0.94);
    tex.rgb = mix(skin, hair, hairMask);

    float progress = getProgress();

    // Keep an underpainting on the real skeleton when the additive pass
    // crosses a depth edge or the camera moves between scan frames.
    float scan = .5+.5*cos(vModelProgress*480.0);
    vec3 plate = vec3(.016,.35,.47)*(.66+.34*scan)+.28*applyAmbient(tex.rgb);
    gl_FragColor = vec4(mix(plate,applyAmbient(tex.rgb),progress),mix(.46,1.,progress));
}
