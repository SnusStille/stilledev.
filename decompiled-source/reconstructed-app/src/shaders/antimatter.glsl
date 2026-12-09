// ActiveTheory Shader: antimatter.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

vec3 getData(sampler2D tex, vec2 uv) {
    return texture2D(tex, uv).xyz;
}

vec4 getData4(sampler2D tex, vec2 uv) {
    return texture2D(tex, uv);
}
