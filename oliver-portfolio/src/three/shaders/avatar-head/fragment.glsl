#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;
uniform vec2 uHeadTextureSize;

varying vec2 vUv;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    float hairMask = 1.0 - smoothstep(0.37, 0.61, dot(tex.rgb, vec3(0.299, 0.587, 0.114)));
    tex.rgb *= mix(vec3(1.0), vec3(0.82, 0.73, 0.66), hairMask);
    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
