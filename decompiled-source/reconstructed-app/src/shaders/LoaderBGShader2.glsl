// ActiveTheory Shader: LoaderBGShader2.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform vec3 uColor;
uniform float uAlpha;
uniform float uVisible;
uniform float uScrollDelta;
uniform float uBottom;
uniform float uProgress;
uniform float uHeight;
uniform float uMobile;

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

#require(transformUV.glsl)
#require(simplenoise.glsl)
#require(range.glsl)
#require(rgb2hsv.fs)


void main() {
    vec2 uv = scaleUV(vUv, vec2(1.0, resolution.x/resolution.y));
    uv = scaleUV(uv, vec2(mix(0.8, 1.5, uMobile) - (1.0-uVisible) * 0.2));
    uv = scaleUV(uv, vec2(1.0 + sin(time * 4.0 - length(uv-0.5) * 20.0) * 0.05));


    vec3 color = vec3(0.0);
    float len = length(uv-0.5);

    float wave = 0.5 + sin(time * 2.0 - length(uv-0.5) * 20.0) * 0.5;


    float lines = step(0.9, fract(uv.x * resolution.x * 0.025));
    lines *= (0.5 + sin(time + fract(uv.y * resolution.y * 0.025 + time * 2.0 + cnoise(uv - time * 0.5 + len * 50.0)) * 10.0) * 0.5);

    color += wave * lines * step(0.1, len);
    color += smoothstep(0.105, 0.1, len) * 0.5;



    color *= step(0.1, len) * smoothstep(0.7, 0.0, len);



    gl_FragColor = vec4(color, uAlpha);
}
