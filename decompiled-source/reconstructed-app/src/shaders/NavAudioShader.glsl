// ActiveTheory Shader: NavAudioShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform vec3 uColor;
uniform float uScroll;
uniform float uAmplitude;
uniform float uAlpha;
uniform float uHover;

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

#require(simplenoise.glsl)
#require(range.glsl)
#require(rgb2hsv.fs)


float waveform(vec2 uv, float time) {
    vec2 waveformUV = uv;
    waveformUV.y += sin(waveformUV.x * 6.0 + time * 4.0) * mix(0.06, 0.09, uHover) * uAmplitude - 0.03;// * smoothstep(0.7, 0.0, abs(waveformUV.x-0.5));

    float wave = smoothstep(0.0 + smoothstep(0.6, 0.2, abs(uv.x-0.5)) * 0.05, 0.0, abs(waveformUV.y-0.5)) * mix(0.5, 0.7, uHover);

    wave = mix(wave, smoothstep(0.01, 0.0, abs(waveformUV.y-0.5)), 1.0-uAmplitude);

    return wave;//* smoothstep(0.0, 1.0, uv.x);
    //return step(0.25, mod(waveformUV.y, 0.3));
}

void main() {
    vec2 uv = vUv;

    vec3 color = uColor;

    vec3 rainbow = vec3(0.7, 0.8, 1.0);
    rainbow = rgb2hsv(rainbow);
    rainbow.x += sin(uv.x * 5.0 + time * 3.0) * 0.08;
    rainbow = hsv2rgb(rainbow);

    float alpha = 0.0;
    float t = time * 0.5 + uScroll * 0.3;
    alpha += waveform(uv, t);
    alpha += waveform(uv, t + sin(t * 2.0 + uv.x * 1.0) * 0.4);
    alpha += waveform(uv, t + cos(t * 2.0 + uv.x * 1.0) * 0.4);
    //alpha += waveform(uv, time + 2.0);
    // alpha = 0.5 + sin(uv.x * 5.0 + time * 10.0) * 0.5;
    // alpha *= 0.5 + cos(abs(uv.y-0.5) * 20.0 + time * 10.0) * 0.5;

    alpha *= uAlpha;

    color = mix(color, rainbow, smoothstep(1.0, -1.0, abs(alpha-0.5)));

    gl_FragColor = vec4(color, alpha);
}
