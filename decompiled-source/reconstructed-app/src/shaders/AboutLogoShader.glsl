// ActiveTheory Shader: AboutLogoShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform sampler2D tVideo;
uniform sampler2D tNormal;
uniform sampler2D tRefraction;
uniform float uAlpha;
uniform float uNormalScale;
uniform float uScrollDelta;
uniform float uVisible;
uniform float uNormalStrength;

#!VARYINGS
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vMUV;
varying vec3 vCameraPos;

#!SHADER: Vertex
#require(matcap.vs)

void main() {
    vUv = uv;
    vec3 pos = position;

    //pos.x -= cos(pos.y * 8.0) * 0.02 * uScrollDelta;
    //pos.z -= sin(pos.y * 8.0) * 0.02 * uScrollDelta;

    vPos = pos;
    vWorldPos = vec3(modelMatrix * vec4(pos, 1.0));
    vNormal = normalMatrix * normal;
    vCameraPos = cameraPosition;
    vViewDir = -vec3(modelViewMatrix * vec4(pos, 1.0));
    vMUV = reflectMatcap(vWorldPos, vNormal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(range.glsl)
#require(simplenoise.glsl)
#require(fresnel.glsl)
#require(rgbshift.fs)
#require(radialblur.fs)
#require(normalmap.glsl)
#require(transformUV.glsl)
#require(blendmodes.glsl)
#require(rgb2hsv.fs)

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
    vec2 uv = vUv;



    vec2 screenuv = gl_FragCoord.xy / resolution;

    uv = scaleUV(uv, vec2(1.8));
    //uv += cnoise(screenuv*0.5 + time * 0.03 - vWorldPos.y * 0.3) * 0.1;
    vec2 normalUV = scaleUV(screenuv, vec2(5.0)) - vNormal.xy * 0.3 - vViewDir.xy * 0.2;
    //normalUV.y -= uScroll * 0.25;
    vec3 normal = crange(texture2D(tNormal, normalUV).rgb, vec3(0.0), vec3(1.0), vec3(-1.0), vec3(1.0));

    uv = rotateUV(uv, 1.0 + sin(time * 0.5) * 0.5);
    uv += normal.xy * 0.02 * uNormalStrength;
    uv += vViewDir.xy * 0.025 * uNormalStrength;
    

    vec4 color = getRGB(tMap, uv, 0.2, 0.001) * 0.6;
    //color *= smoothstep(0.0, 0.1, vUv.x);
    //color *= smoothstep(0.75, 0.65, vUv.x);
    //color *= smoothstep(0.75, 0.65, vUv.x);

    float center = smoothstep(0.35, 0.25, length(vPos));

    float f = getFresnel(vNormal + normal * 0.05, vViewDir, 1.8);    
    screenuv -= vNormal.xy * 0.1;
    screenuv += normal.xy * 0.01;

    vec3 video = texture2D(tVideo, scaleUV(screenuv, vec2(0.8))).rgb;
    color.rgb += blendSoftLight(color.rgb, video, 0.8);//rainbowColor(f);

    color.rgb *= smoothstep(0.0, 0.1, vUv.y);
    color.rgb *= smoothstep(0.0, 0.1, vUv.x);
    //color.rgb *= smoothstep(0.75, 0.65, vUv.y);

    vec2 refractionuv = gl_FragCoord.xy / resolution;
    refractionuv += vNormal.xy * 0.25 * uNormalStrength;
    refractionuv += normal.xy * 0.06 * uNormalStrength;
    //refractionuv = rotateUV(refractionuv, vNormal.y * 1.0);

    vec3 refractionTex = radialBlur(tRefraction, refractionuv, 8.0, 8.0).rgb;
    color.rgb += refractionTex * 0.6;//blendOverlay(color.rgb, refractionTex, refractionTex.r * 10.0);//radialBlur(tRefraction, screenuv, 5.0, 5.0) * 0.8;

    color += texture2D(tMap, vMUV);
    color.rgb = blendOverlay(color.rgb, rainbowColor(f * 0.3), 0.1);
    color.rgb += rainbowColor(f * 0.2) * 0.05;
    color *= 1.0 + f * .6;
    color.rgb += pow(f, 2.0) * 0.8 * mix(video, vec3(1.0), 0.6);

    color.rgb = blendSoftLight(color.rgb, vec3(1.0), smoothstep(0.2, 0.0, f) * mix(0.0, 1.0, abs(sin(time * 0.4 - f*2.0 - vViewDir.x * 2.0)))*2.0);

    vec3 hueShift = rgb2hsv(color.rgb);
    hueShift.x += sin(time * 0.5 + normal.x * 3.0 + vNormal.x * 0.5) * 0.1;
    hueShift.y *= 0.7;
    color.rgb = hsv2rgb(hueShift);

    color.rgb = pow(color.rgb*1.0, vec3(1.5));
    color.a *= uAlpha;
    
    #drawbuffer Color gl_FragColor = color;
    #drawbuffer Refraction gl_FragColor = vec4(0.0);
}
