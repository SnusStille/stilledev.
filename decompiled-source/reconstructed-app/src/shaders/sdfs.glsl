// ActiveTheory Shader: sdfs.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

vec3 applyQuaternion(vec3 vec, vec4 quat) {
    return vec + 2.0 * cross(quat.xyz, cross(quat.xyz, vec) + quat.w * vec);
}

float logoSegmentDistance(vec2 point, vec2 start, vec2 end) {
        vec2 segment = end - start;
        float t = clamp(dot(point - start, segment) / dot(segment, segment), 0.0, 1.0);
        return length(point - (start + segment * t));
}

float logo_sdf(vec3 p) {
        vec2 shape = p.xy;
        float sdf = logoSegmentDistance(shape, vec2(-0.25, 0.27), vec2(0.18, 0.27));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.18, 0.27), vec2(0.26, 0.21)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.26, 0.21), vec2(0.26, 0.15)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.26, 0.15), vec2(0.18, 0.09)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.18, 0.09), vec2(-0.18, -0.09)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.18, -0.09), vec2(-0.26, -0.15)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.26, -0.15), vec2(-0.26, -0.21)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.26, -0.21), vec2(-0.18, -0.27)));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.18, -0.27), vec2(0.25, -0.27)));
        return max(sdf - 0.075, abs(p.z) - 0.0256);
}

vec3 logo_norm(vec3 p) {
    mat3 k = mat3(p,p,p)-mat3(0.001);
    return normalize(logo_sdf(p) - vec3(logo_sdf(k[0]),logo_sdf(k[1]),logo_sdf(k[2])));
}
