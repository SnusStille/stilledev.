#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;

varying vec2 vUv;
varying vec3 vLocal;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    // Hair follows the hairline: high at the brow, lower towards the nape.
    float height = -vLocal.z;
    float back = smoothstep(0.05, 1.05, vLocal.y);
    float line = mix(3.02, 2.70, back);
    float hairMask = smoothstep(line - 0.05, line + 0.09, height);

    float shading = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    vec3 hair = tex.rgb * vec3(0.15, 0.12, 0.10) * (0.82 + 0.55 * shading);
    tex.rgb = mix(tex.rgb, hair, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
