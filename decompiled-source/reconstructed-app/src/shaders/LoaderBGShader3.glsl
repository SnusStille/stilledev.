// ActiveTheory Shader: LoaderBGShader3.glsl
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

// float waveform(vec2 uv, float time) {
//     vec2 waveformUV = uv;
//     // return smoothstep(0.0 + smoothstep(0.6, 0.0, abs(uv.x-0.5)) * 0.08, 0.0, abs(waveformUV.y-0.5)) * 0.5;
// }

const float PI = 3.141592653589793;

float drawLine(vec2 uv, float offset) {
    vec2 circleUv = uv - 0.5;
    float r = 0.2; 
    float t = 0.003; 
    float a = (35.0 + 17.0*cos(-3.0*time + offset));
    vec2 up = vec2(cos(-3.0*time + offset), sin(-3.0*time + offset));
    float c = cos(time - radians(81.0 + time * 1.0)); 
    
    float d1 = abs(length(circleUv) - r) - t;
    float w1 = 2.0*fwidth(d1); // proportional to how much `d1` change between pixels
    float s1 = smoothstep(w1/2.0, -w1/2.0, d1); 

    float d2 = dot(up, normalize(circleUv)) - c;
    float w2 = 2.0*fwidth(d2); // proportional to how much `d2` changes between pixels
    float s2 = smoothstep(w2/2.0, -w2/2.0, d2); 

    float s = s1*(1.0 - s2);
    return s;
}

void main() {
    vec2 uv = scaleUV(vUv, vec2(1.0, resolution.x/resolution.y));
    uv = scaleUV(uv, vec2(mix(0.8, 1.5, uMobile) - (1.0-uVisible) * 0.2));
    uv = scaleUV(uv, vec2(1.0 + sin(time * 3.0 - length(uv-0.5) * 20.0) * 0.06));

    //uv = rotateUV(uv, uVisible * 3.0);

    // Gradient Corners
    vec3 gradient = vec3(0.5, 0.4, 1.0);
    gradient = rgb2hsv(gradient);
    gradient.x += cnoise(vUv*3.0 + length(uv-0.5) * 30.0 - time * 0.2) * 0.1 + 0.8;
    gradient.y *= 0.8;
    gradient = hsv2rgb(gradient);

    vec3 color = vec3(0.0);

    color += drawLine(scaleUV(uv, vec2(0.4)), 0.0) * gradient * 0.5;//
    color += drawLine(scaleUV(uv, vec2(0.4)), 2.0) * gradient * 0.5;///
    color += drawLine(scaleUV(uv, vec2(0.4)), 4.0) * gradient * 0.5;//

    float len = length(uv-0.5);
    float wave = 0.5 + sin(time * 1.0 - length(uv-0.5) * 20.0) * 0.5;
    float lines = step(0.85, fract(uv.x * resolution.x * 0.02));
    lines *= (0.5 + sin(time + fract(uv.y * resolution.y * 0.005 + time * 1.0 + cnoise(uv - time * 0.5 + len * 50.0) * 0.05) * 10.0) * 0.5);
    color += wave * lines * step(0.1, len) * gradient * smoothstep(0.7, 0.1, len);

    color.rgb *= smoothstep(0.0, 0.4, uProgress);
    color.rgb *= uVisible;
    color.rgb -= getNoise(uv, time) * 0.2;

    color.rgb += 0.05;

    gl_FragColor = vec4(color, uAlpha);
}
