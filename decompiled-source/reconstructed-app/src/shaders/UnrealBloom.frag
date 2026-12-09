// ActiveTheory Shader: UnrealBloom.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tUnrealBloom;

vec3 getUnrealBloom(vec2 uv) {
    return texture2D(tUnrealBloom, uv).rgb;
}
