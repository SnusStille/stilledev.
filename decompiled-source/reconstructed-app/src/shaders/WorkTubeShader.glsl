// ActiveTheory Shader: WorkTubeShader.glsl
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

    vec3 pos = position;

    pos.x += cos(pos.y * 0.6) * 2.0;
    pos.z += sin(pos.y * 0.6) * 2.0;

    vPos = pos;
    vWorldPos = vec3(modelMatrix * vec4(pos, 1.0));
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(simplenoise.glsl)
#require(range.glsl)

void main() {
    vec2 uv = vUv;
    //vec4 color = texture2D(tMap, uv);

    float noise = fract(vWorldPos.y * 0.2 + time * 0.3);
    noise = smoothstep(0.5, 0.0, abs(noise-0.5));
    vec3 color = vec3(pow(noise, 5.0));
    
    gl_FragColor = vec4(color, 1.0);
}
