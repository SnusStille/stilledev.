// ActiveTheory Shader: waternormals.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

vec4 getWaterNoise(sampler2D tNormal, vec2 uv, float speed, float scale){
    float time = time * 0.2 * speed;
    vec2 uv0 = (uv/103.0)+vec2(time/17.0, time/29.0);
    vec2 uv1 = uv/107.0-vec2(time/-19.0, time/31.0);
    vec2 uv2 = uv/vec2(897.0, 983.0)+vec2(time/101.0, time/97.0);
    vec2 uv3 = uv/vec2(991.0, 877.0)-vec2(time/109.0, time/-113.0);
    vec4 noise = (texture2D(tNormal, uv0 * scale)) +
    (texture2D(tNormal, uv1 * scale)) +
    (texture2D(tNormal, uv2 * scale)) +
    (texture2D(tNormal, uv3 * scale));
    return noise*0.5-1.0;
}

vec3 getWaterNormal(sampler2D tNormal, vec2 uv, float speed, float scale) {
    vec4 noise = getWaterNoise(tNormal, uv, speed, scale);
    vec3 surfaceNormal = normalize(noise.xzy * vec3(2.0, 1.0, 2.0));
    return surfaceNormal;
}
