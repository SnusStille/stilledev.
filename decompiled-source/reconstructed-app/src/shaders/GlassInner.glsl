// ActiveTheory Shader: GlassInner.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS

#!VARYINGS
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vPos;

#!SHADER: Vertex
void main() {
    vNormal = normal;
    vViewDir = -vec3(modelViewMatrix * vec4(position, 1.0));
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(range.glsl)
#require(simplenoise.glsl)
#require(eases.glsl)

void main() {
    gl_FragColor = mix(vec4(0.0), vec4(1.4), vNormal.y) * crange(cnoise(vViewDir*0.2 + 0.5), -1.0, 1.0, 0.0, 1.0);
    gl_FragColor.rgb += cnoise(vViewDir) * 0.05;
    gl_FragColor.rgb += quarticIn(crange(abs(vPos.x), 0.5, 0.3, 1.0, 0.0) * crange(abs(vPos.z), 0.5, 0.3, 1.0, 0.0)) * 0.1;
}
