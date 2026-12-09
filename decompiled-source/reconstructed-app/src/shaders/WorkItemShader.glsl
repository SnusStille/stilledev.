// ActiveTheory Shader: WorkItemShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform sampler2D tVideo;
uniform sampler2D tRefraction;
uniform sampler2D tEnv;
uniform sampler2D tNormal;
uniform float uFresnelPow;
uniform float uDistortStrength;
uniform float uRefractionRatio;
uniform vec3 uColor;
uniform float uHover;
uniform vec2 uMouse;
uniform float uVideoBlend;
uniform vec2 uScale;
uniform float uPhone;

#!VARYINGS
varying vec2 vUv;
varying float vBackface;
varying float vSide;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vReflection;
varying vec3 vRefraction;
varying vec3 vPos;
varying float vDist;
#!SHADER: Vertex

#require(refl.vs)

void main() {
    vec3 pos = position;

    pos.z += sin(time * 0.5 + abs(0.5-pos.x) * 3.0) * 0.1 + uHover * 0.2;
    pos.y -= pos.x * mix(0.08, 0.14, uPhone);
    pos.x -= vec2(uMouse-0.5).x * 0.03;
    
    //pos.z += sin(time * 1.0 + uv.x * 10.0) * 0.5;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);

    vUv = uv;

    vUv.y += pos.x * mix(0.08, 0.2, uPhone) * 0.2;
    vReflection = reflection(worldPos);
    vRefraction = refraction(worldPos, uRefractionRatio);

    vPos = pos;
    vWorldPos = worldPos.xyz;
    vNormal = normalMatrix * normal;
    vViewDir = -vec3(modelViewMatrix * vec4(pos, 1.0));
    vDist = vWorldPos.x - cameraPosition.x;

    if (normal.z < 0.0) {
        vUv.x = 1.0 - vUv.x;
        vBackface = 1.0;
    }
    vSide = abs(normal.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(radialblur.fs)
#require(range.glsl)
#require(simplenoise.glsl)
#require(fresnel.glsl)
#require(eases.glsl)
#require(refl.fs)
#require(rgbshift.fs)
#require(transformUV.glsl)
#require(normalmap.glsl)
#require(blendmodes.glsl)

vec3 rainbowColor(float t) {
    t = mod(t, 1.0); // Wraps the t value between 0.0 and 1.0
    if (t < 0.03) return mix(vec3(0.5, 0.0, 0.5), vec3(0.5, 0.0, 1.0), t / 0.03); // violet to blue
    else if (t < 0.06) return mix(vec3(0.5, 0.0, 1.0), vec3(0.0, 0.0, 1.0), (t - 0.03) / 0.03); // blue to darker blue
    else if (t < 0.09) return mix(vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 1.0), (t - 0.06) / 0.03); // darker blue to cyan
    else if (t < 0.12) return mix(vec3(0.0, 1.0, 1.0), vec3(0.0, 1.0, 0.0), (t - 0.09) / 0.03); // cyan to green
    else if (t < 0.18) return mix(vec3(0.0, 1.0, 0.0), vec3(1.0, 1.0, 0.0), (t - 0.12) / 0.06); // green to yellow
    else if (t < 0.24) return mix(vec3(1.0, 1.0, 0.0), vec3(1.0, 0.5, 0.0), (t - 0.18) / 0.06); // yellow to orange
    else return mix(vec3(1.0, 0.5, 0.0), vec3(1.0, 0.0, 0.0), (t - 0.24) / 0.06); // orange to red
}

void main() {
    vec2 normalUV = scaleUV(vUv, vec2(0.5)) + vNormal.xy * 0.02;
    normalUV += cnoise(vUv*1.0 + time * 0.06) * 0.01;
    //normalUV.y -= uScroll * 0.25;
    vec3 normal = crange(texture2D(tNormal, normalUV).rgb, vec3(0.0), vec3(1.0), vec3(-1.0), vec3(1.0));
    //uv += normal.xy * 0.02;

    float f = getFresnel(vNormal, vViewDir, uFresnelPow);
    vec3 r = rainbowColor(f * 0.5);
    if (r.r > 0.99) r *= 0.0;
    
    vec2 ruv = gl_FragCoord.xy / resolution;
    ruv -= 0.05 * vNormal.xy;// * f * uDistortStrength;
    ruv -= normal.xy * (uHover * 0.03 + 0.02 + sin(time * 2.0 + vUv.x * 5.0) * 0.005);
    ruv = scaleUV(ruv, vec2(1.1 + uHover*0.05));
    ruv += (uMouse-0.5) * 0.02;
    vec3 refraction = pow(radialBlur(tRefraction, ruv, 5.0, 5.0).rgb, vec3(1.5));

    float edges = smoothstep(0.5, 6.0, abs(vViewDir.x-0.5));
    float fadeVideo = smoothstep(3.0, 1.0, abs(vWorldPos.y-cameraPosition.y));
    vec2 videoUV = scaleUV(vUv, vec2(0.65, 0.52));
    videoUV += vec2(0.3, -0.5);
    videoUV.x += edges * 0.5;

    videoUV -= 0.5;
    videoUV *= 0.8;
    videoUV += 0.5;
    videoUV = mix(videoUV, scaleUV(gl_FragCoord.xy / resolution, vec2(0.6)), 0.3);

    //videoUV += vec2(uMouse.x, 1.0-uMouse.y) * 0.1;
    //videoUV = scaleUV(videoUV, vec2(1.05));
    videoUV = scaleUV(videoUV, uScale);


    vec2 imageUV = videoUV - normal.xy * 0.05 * (1.0-uVideoBlend);
    vec3 image = getRGB(tMap, scaleUV(imageUV, vec2(1.0 + (1.0-uVideoBlend) * 0.1)), 0.0, 0.005 * edges).rgb * 0.7;
    //image *= mix(1.0, 0.2, edges);
    
    vec3 video = getRGB(tVideo, scaleUV(videoUV, vec2(1.0 + (1.0-uVideoBlend) * 0.1)), 0.0, 0.005 * edges).rgb;
    video = mix(image, video, uVideoBlend);
    video *= smoothstep(0.7, 0.0, abs(videoUV.x-0.5)) * smoothstep(0.5, 0.4, abs(videoUV.y-0.5));
    video *= mix(0.2, 1.0, fadeVideo);

    vec4 color = vec4(vec3(0.0), 1.0);
    //color.rgb += r * mix(0.025, 0.25, vSide);
    color += envColorEquiRGB(tEnv, vRefraction, 0.2, 0.05) * 0.08;
    color.rgb += pow(min(vec3(0.5), video), vec3(1.0)) * 0.45;
    color.rgb += 0.01 * vUv.x + 0.01 * vUv.y;
    color.rgb *= 1.0 + 1.0 * pow(vSide, 3.0);

    vec4 refractionOut = color;

    if (vBackface < 0.5) {
        refractionOut = vec4(0.0);
    } else {
        //color.rgb = blendSoftLight(color.rgb, uColor, 0.4);
    }
    //color.rgb = min(vec3(0.5), color.rgb);

    color.rgb += refraction * mix(1.1, 0.3, smoothstep(0.65, 0.0, length(vUv-0.5))) * mix(1.0, 0.7, uHover);
    color.rgb = blendSoftLight(color.rgb, video, smoothstep(0.7, 0.0, length(vUv-0.5)) * 1.0);
    color.rgb *= 1.0 + sin(time * 2.0 + vUv.x * 5.0) * 0.15;
    //color.rgb = max(vec3(0.07), color.rgb);
    vec2 offset = mix(vec2(0.5, 0.5), vec2(uMouse.x, 1.0-uMouse.y), uHover);
    color.rgb = blendAdd(color.rgb, uColor, mix(0.0, 0.3 + uHover * 0.2, smoothstep(0.7, -0.1, length(vUv-offset))));

    color.rgb *= 1.0 + vSide * uHover * 0.2 + 0.3 * smoothstep(0.5, 0.0, abs(uHover-0.5));
    

    //color.rgb += uHover * 0.01 + uHover * pow(vSide, 10.0) * 0.5;

    #drawbuffer Color gl_FragColor = color;
    #drawbuffer WorkRefraction gl_FragColor = refractionOut;
}
