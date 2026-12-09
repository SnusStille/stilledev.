// ActiveTheory Shader: HomeBGShader.glsl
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

void main() {
    vec2 uv = vUv;
    uv *= 0.5;
    vec4 color = texture2D(tMap, uv);

    color.rgb *= smoothstep(30.0, 0.0, abs(vWorldPos.y-5.0)) * 0.1;
    
    gl_FragColor = color;
    gl_FragColor.a *= uAlpha;
}
