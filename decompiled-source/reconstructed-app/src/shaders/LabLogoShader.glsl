// ActiveTheory Shader: LabLogoShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform float uAlpha;

#!VARYINGS
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vWorldPos;

#!SHADER: Vertex

void main() {
    vUv = uv;
    vPos = position;
    vWorldPos = vec3(modelMatrix * vec4(position, 1.0));
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(range.glsl)
#require(transformUV.glsl)

void main() {
    vec2 uv = vUv;
    vec4 color = texture2D(tMap, uv);

    color.a *= 0.7 + sin(-time + length(uv-0.5) * 10.0) * 0.3;

    color.a = mix(color.a, 1.0, smoothstep(0.8, 1.0, uAlpha));
    
    gl_FragColor = color;
    gl_FragColor.a *= uAlpha;
}
