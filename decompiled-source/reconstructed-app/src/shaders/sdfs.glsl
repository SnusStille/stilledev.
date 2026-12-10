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
        float sdf = logoSegmentDistance(shape, vec2(0.2158, 0.1701), vec2(0.1827, 0.2383));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.1827, 0.2383), vec2(0.085, 0.277));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.085, 0.277), vec2(-0.0641, 0.2786));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.0641, 0.2786), vec2(-0.1711, 0.2357));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.1711, 0.2357), vec2(-0.2153, 0.1584));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.2153, 0.1584), vec2(-0.211, 0.1162));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.211, 0.1162), vec2(-0.1879, 0.0785));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.1879, 0.0785), vec2(-0.1091, 0.0308));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.1091, 0.0308), vec2(0.1544, -0.0524));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.1544, -0.0524), vec2(0.2027, -0.0978));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.2027, -0.0978), vec2(0.2153, -0.1584));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.2153, -0.1584), vec2(0.199, -0.2052));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.199, -0.2052), vec2(0.1579, -0.2452));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.1579, -0.2452), vec2(0.0949, -0.2721));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.0949, -0.2721), vec2(0.0184, -0.2831));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(0.0184, -0.2831), vec2(-0.0747, -0.2786));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.0747, -0.2786), vec2(-0.1507, -0.2579));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.1507, -0.2579), vec2(-0.199, -0.2215));
        sdf = min(sdf, logoSegmentDistance(shape, vec2(-0.199, -0.2215), vec2(-0.2158, -0.1735));
        return max(sdf - 0.0659, abs(p.z) - 0.0256);
}

vec3 logo_norm(vec3 p) {
    mat3 k = mat3(p,p,p)-mat3(0.001);
    return normalize(logo_sdf(p) - vec3(logo_sdf(k[0]),logo_sdf(k[1]),logo_sdf(k[2])));
}
