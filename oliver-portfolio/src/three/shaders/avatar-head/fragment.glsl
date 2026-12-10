#include ../includes/avatar-progress/fragment.glsl;
#include ../includes/about-ambient.glsl;

uniform sampler2D uHeadTexture;
uniform vec2 uHeadTextureSize;

varying vec2 vUv;
varying float vHeadHeight;

void main() {
    vec4 tex = texture2D(uHeadTexture, vUv);

    // Everything above the hairline is hair: dark brown, keeping the shading
    // that is already painted into the head texture.
    float hairMask = smoothstep(2.88, 3.04, vHeadHeight);
    float shading = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    vec3 hairTint = vec3(0.33, 0.24, 0.17) * (0.85 + 0.5 * shading);
    tex.rgb = mix(tex.rgb, tex.rgb * hairTint, hairMask);

    float progress = getProgress();

    gl_FragColor = vec4(applyAmbient(tex.rgb), progress);
}
