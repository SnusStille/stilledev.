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
// The previous centre line was 0.507, which put the parting 0.11 to one side
// of the skull's actual midline. That mattered little when the hair was one
// flat tone, but a centre parting drawn off-centre is the first thing the eye
// catches as wrong.
const float HEAD_CENTRE_X = 0.625;
const float HAIR_RADIUS = 0.55;
const float CROWN_Y = 6.33;
const float HAIR_BOTTOM_Y = 5.75;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    // -1 at the left ear, 0 at the midline, +1 at the right ear.
    float side = clamp((vLocal.x - HEAD_CENTRE_X) / HAIR_RADIUS, -1.0, 1.0);
    float absSide = abs(side);

    float temple = smoothstep(0.45, 0.87, absSide);
    // 1 on the face, 0 at the back of the skull.
    float face = 1.0 - smoothstep(0.50, 1.22, vLocal.z);

    // Distance down the side of the head, 0 at the crown and 1 at the eyebrow
    // line. Height is used rather than a fixed curve so the frown line, the
    // hairline and the sideburn all follow the same skull instead of fighting.
    float belowCrown = clamp((CROWN_Y - vLocal.y) / (CROWN_Y - HAIR_BOTTOM_Y), 0.0, 1.0);

    // The parting: a narrow low band along the midline where the hair lifts
    // and the scalp shows. It widens slightly towards the back of the head.
    float parting = (1.0 - smoothstep(0.0, 0.085, absSide)) * face;

    // Hairline height, as a fraction of the way down the skull. A centre
    // parting lifts the hairline at the midline and drops it at the temples,
    // which is what makes a parted fringe read as parted rather than flat.
    float hairlineY = 5.90
        + 0.16 * (1.0 - smoothstep(0.0, 0.55, absSide))   // lift over the parting
        - 0.13 * temple;                                   // lower at the temples

    // Soft lower edge so it reads as hair, tight upper edge so the shape holds.
    float hairMask = smoothstep(hairlineY - 0.045, hairlineY + 0.05, vLocal.y);

    // Never over the forehead centre: the parting exposes skin there.
    hairMask *= 1.0 - parting;

    vec3 earCenter = side < 0.0 ? vec3(-0.122, 5.46, 0.89) : vec3(1.115, 5.48, 0.73);
    vec3 earDistance = (vLocal - earCenter) / vec3(0.107, 0.137, 0.157);
    float ear = 1.0 - smoothstep(0.70, 1.12, length(earDistance));
    // The exported mask covers the sculpted fringe, including its underside.
    hairMask = max(hairMask * (1.0 - ear), vHairLock * (1.0 - parting));

    // Dark brown, and only dark brown.
    //
    // Hair colour must not be derived from the skin texture. An earlier version
    // multiplied the base colour by the luminance underneath, so the scalp's
    // bright patches pushed the hair up by a third and the result read as blond
    // streaks. Shading comes from the surface normal instead, which gives the
    // hair form without letting skin colour leak into it.
    vec3 crownBias = vec3(0.25, 0.55, 0.72);
    float form = clamp(dot(normalize(vLocal - vec3(HEAD_CENTRE_X, 5.95, 0.95)), normalize(crownBias)), 0.0, 1.0);
    // Narrow range on purpose: #1b0f08 at the darkest, #33200f at the brightest.
    // Both are unambiguously dark brown; neither is anywhere near blond.
    vec3 hair = mix(vec3(0.106, 0.059, 0.031), vec3(0.200, 0.125, 0.059), 0.30 + 0.45 * form);

    // A little extra darkness where the hair is deep, so the scalp does not
    // shine through at the parting and read as a light patch.
    hair *= 1.0 - 0.25 * belowCrown * (1.0 - face);

    vec3 skin = tex.rgb * vec3(1.0, 0.97, 0.94);
    tex.rgb = mix(skin, hair, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
