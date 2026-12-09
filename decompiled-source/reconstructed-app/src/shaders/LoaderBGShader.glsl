// ActiveTheory Shader: LoaderBGShader.glsl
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
uniform float uBars;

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

// float waveform(vec2 uv, float t) {
//     vec2 waveformUV = uv;
//     // return smoothstep(0.0 + smoothstep(0.6, 0.0, abs(uv.x-0.5)) * 0.08, 0.0, abs(waveformUV.y-0.5)) * 0.5;
// }

const float PI = 3.141592653589793;

float drawLine(vec2 uv, float offset) {
    vec2 circleUv = uv - 0.5;
    // radius of circle
    float r = 0.2; 
    
    // thickness of circle
    float t = 0.0015; 
    
    // half angle
    float a = (35.0 + 17.0*cos(-3.0*t + offset));

    // vector from the circle origin to the middle of the arc
    vec2 up = vec2(cos(1.0*t + offset), sin(-1.0*t + offset));
        
    // cos(angle/2.0), where `angle` is the full arc length
    float c = cos(a*3.1416/180.0); 
    // in particular:
    // c =  1.0 gives a 0 degree arc, 
    // c =  0.0 gives a 180 degree arc, 
    // c = -1.0 gives a 360 degree arc

    c = -0.4;
    
    // smoothing perpendicular to the arc
    float d1 = abs(length(circleUv) - r) - t;
    float w1 = 2.0*fwidth(d1); // proportional to how much `d1` change between pixels
    float s1 = smoothstep(w1/2.0, -w1/2.0, d1); 

    // smoothing along the arc
    float d2 = dot(up, normalize(circleUv)) - c;
    float w2 = 2.0*fwidth(d2); // proportional to how much `d2` changes between pixels
    float s2 = smoothstep(w2/2.0, -w2/2.0, d2); 

    // mix perpendicular and parallel smoothing
    float s = s1*(1.0 - s2);
    return s;
}

void main() {

    float t = time * 0.1 + uProgress * 4.0 + 1.6;
    vec2 uv = scaleUV(vUv, vec2(1.0, resolution.x/resolution.y));
    uv = scaleUV(uv, vec2(mix(0.9, 1.5, uMobile) + (1.0-uVisible) * 0.2));
    uv = rotateUV(uv, uVisible * 3.0);

    vec2 gradientUv = uv;
    gradientUv += cnoise(uv*2.0 - t * 0.1 + length(uv-0.5) * 2.0) * 0.01;
    vec4 color = vec4(vec3(0.0), 1.0);

    vec2 barUV = scaleUV(vUv, vec2(1.0, 1.0));
    barUV = scaleUV(barUV, vec2(1.0 + sin(t * 0.5 - length(barUV-0.5)*30.0) * mix(0.1, 0.4, smoothstep(0.3, 0.1, length(uv-0.5)))));
    barUV = rotateUV(barUV, radians(mix(0.0, 90.0, uMobile)));

    //barUV.x += (1.0/uBars) * 0.5;
    float bars = fract(barUV.x * uBars);
    bars *= (0.5 + sin(t + bars * 10.0 - length(uv-0.5) * 30.0 + t * 1.0) * 0.5);
    
    vec3 rainbow = vec3(0.5, 0.8, 1.0);
    rainbow = rgb2hsv(rainbow);
    rainbow.x += (0.5-bars) * 0.12 + 0.05 + sin(t * 1.0 - bars * 2.0) * 0.05;
    rainbow.x -= length(uv-0.5) * 0.2;
    rainbow.y *= 0.9;
    rainbow = hsv2rgb(rainbow);

    rainbow *= step(0.85, bars) * smoothstep(0.5, 0.3, length(uv-0.5));
    rainbow = mix(rainbow, vec3(1.0), step(0.98, bars) - step(0.9, bars));
    //rainbow *= step(0.92, bars);

    color.rgb += rainbow * step(0.02*uProgress, length(uv-0.5)) * step(0.08, length(uv-0.5)) * (1.0-step(0.4, length(uv-0.5))) * 0.9; 

    // Gradient Corners
    vec3 gradient = vec3(0.5, 0.4, 1.0);
    gradient = rgb2hsv(gradient);
    gradient.x += cnoise(vUv*2.5 - t * 0.04) * 0.05 + 0.87;
    gradient.y *= 0.9;
    gradient = hsv2rgb(gradient);
    //float gNoise = (0.5 + cnoise(uv*2.0 + t * 0.2) * 0.5);
    color.rgb += gradient * step(0.08, length(uv-0.5)) * smoothstep(0.09, 0.08, length(uv-0.5)) * (0.5 + sin(t * 4.0) * 0.3) * 0.5;
    //color.rgb += gradient * 0.5 * smoothstep(0.2, 0.7, length(uv-0.5));

    color.rgb += drawLine(scaleUV(uv, vec2(0.4)), 0.0) * gradient * 0.5;//
    color.rgb += drawLine(scaleUV(uv, vec2(0.4)), 2.0) * gradient * 0.5;///
    color.rgb += drawLine(scaleUV(uv, vec2(0.4)), 4.0) * gradient * 0.5;//
    color.rgb += step(0.2, bars) * 0.06 * smoothstep(0.5, 0.0, length(uv-0.5)) * step(0.08, length(uv-0.5));

    color.rgb *= smoothstep(0.0, 0.4, uProgress);
    color.rgb *= uVisible;
    color.rgb -= getNoise(uv, t) * 0.2;
    color.rgb += 0.03;

    color.rgb *= smoothstep(0.4, 0.0, length(vUv-0.5));

    gl_FragColor = color;
    gl_FragColor.a *= uAlpha;
}
