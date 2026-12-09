// ActiveTheory Shader: HomeVideoShader.glsl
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

    pos.z -= (-0.5 + smoothstep(1.0, 0.0, abs(uv.x-0.5))) * 20.0;

    vWorldPos = vec3(modelMatrix * vec4(pos, 1.0));
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

    vPos = pos;
}

#!SHADER: Fragment

void main() {
    vec2 uv = vUv;
    vec4 color = texture2D(tMap, uv);

    //color.rgb *= smoothstep(0.5, 0.49, abs(uv.x-0.5));
    //color.rgb *= smoothstep(0.5, 0.47, abs(uv.y-0.5));
    color.rgb *= smoothstep(0.5, 0.05, length(uv-0.5));

    color *= uAlpha;

    #drawbuffer Color gl_FragColor = color;
    #drawbuffer HomeRefraction gl_FragColor = color;
    #drawbuffer HomeVolumetricLight gl_FragColor = color;
}
