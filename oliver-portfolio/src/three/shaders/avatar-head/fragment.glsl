#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;

varying vec2 vUv;
varying vec3 vLocal;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    float side = clamp((vLocal.x - 0.507) / 0.7, -1.0, 1.0);
    float brow = 1.0 - smoothstep(0.7, 1.29, vLocal.z);
    float temple = smoothstep(0.48, 0.88, abs(side));
    float sweep = 0.065 * sin(side * 3.4 + 0.35);
    float hairline = mix(5.43, 5.96 + sweep - temple * 0.17, brow);
    float hairMask = smoothstep(hairline - 0.025, hairline + 0.038, vLocal.y);

    float shading = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float flow = 0.5 + 0.5 * sin((vLocal.z + side * 0.31 + vLocal.y * 0.34 + 0.045 * sin(side * 4.0)) * 49.0);
    float sheen = pow(flow, 3.0) * smoothstep(5.79, 6.21, vLocal.y);
    vec3 hair = vec3(0.22, 0.123, 0.078) * (0.56 + 0.94 * shading)
        + vec3(0.083, 0.049, 0.028) * sheen;
    vec3 skin = tex.rgb * vec3(1.0, 0.97, 0.94);
    tex.rgb = mix(skin, hair, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
