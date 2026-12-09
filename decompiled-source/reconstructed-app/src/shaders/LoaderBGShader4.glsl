// ActiveTheory Shader: LoaderBGShader4.glsl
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
#require(blendmodes.glsl)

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

float waveform(vec2 uv, float time) {
    vec2 waveformUV = uv;
    waveformUV.y += sin(waveformUV.x * 10.0 + time * 4.0 + (1.0-uVisible) * 2.0) * mix(0.012, 0.022, smoothstep(0.5, 0.0, vUv.y));// * smoothstep(0.7, 0.0, abs(waveformUV.x-0.5));
    float wave = smoothstep(0.0 + smoothstep(0.6, 0.2, abs(uv.x-0.5)) * 0.03, 0.0, abs(waveformUV.y-0.5)) * 0.5;
    return wave;
}

void main() {
    vec3 color = vec3(0.0);

    vec2 uv = rotateUV(vUv, radians(90.0));
    uv.x += (0.63 - 0.3 * (1.0-uVisible));

    float t = time * 0.5;
    color += waveform(uv, t);
    color += waveform(uv, t + sin(t * 2.0 + uv.x * 1.0) * 0.3);
    color += waveform(uv, t + cos(t * 2.0 + uv.x * 1.0) * 0.3);

    // vec2 lineUV = vUv;
    // lineUV.y += 0.02 * (1.0-pow(uVisible, 5.0));
    // color += drawLine(scaleUV(lineUV, vec2(0.4)), 0.0) * 0.4 * pow(uVisible, 20.0);//
    // color += drawLine(scaleUV(lineUV, vec2(0.4)), 2.0) * 0.4 * pow(uVisible, 20.0);///
    // color += drawLine(scaleUV(lineUV, vec2(0.4)), 4.0) * 0.4 * pow(uVisible, 20.0);//

    color.rgb -= getNoise(uv, time) * 0.5;
    color.rgb += 0.1;
    vec3 gradient = vec3(0.1, 1.0, 1.0);

    gradient = rgb2hsv(gradient);
    gradient.x += color.r * 0.45 - 0.15;
    gradient = hsv2rgb(gradient);

    color.rgb = blendOverlay(color.rgb, gradient, 0.8);




    //color.rgb *= smoothstep(-0.5, 0.4, vUv.y * uAlpha);

    //color = mix(color, vec3(0.0, 1.0, 1.0), pow(color.r, 5.0));

    gl_FragColor = vec4(color, uAlpha);
}
