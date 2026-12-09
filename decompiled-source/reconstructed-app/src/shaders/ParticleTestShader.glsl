// ActiveTheory Shader: ParticleTestShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec4 random;

#!UNIFORMS
uniform sampler2D tPos;
uniform sampler2D tLightTexture;
uniform sampler2D tPointColor;
uniform sampler2D tMap;
uniform sampler2D tVideo;
uniform vec3 uLightPos;
uniform vec3 uTint;
uniform vec3 uLogoPos;
uniform float DPR;
uniform float uScroll;
uniform float uVisible;
uniform float uPulse;
uniform float uSizeBias;

#!VARYINGS
varying vec3 vLightColor;
varying vec3 vPos;
varying vec4 vRandom;
varying float vScale;
varying float vDist;
varying float vRipple;
varying float vRippleDist;
varying vec3 vWorldPos;
varying vec2 vUv;

#!SHADER: Vertex

const float PI = 3.1415926535897932384626433832795;

#require(range.glsl)
#require(lighting.vs)
#require(simplenoise.glsl)

void main() {
    vec4 decodedPos = texture2D(tPos, position.xy);
    vec3 pos = decodedPos.xyz;
    
    float funnel = smoothstep(8.0, 5.0, length(pos.xz));
    //funnel *= smoothstep(4.0, 5.0, length(pos.xz - 2.0));
    float scrollMove = smoothstep(0.9, 0.0, uScroll) * mix(2.0, mix(27.0, -10.0, (1.0-uVisible)), pow(random.y, mix(40.0, 2.0, funnel)));

    pos.y += (1.0-uVisible) * 10.0 * random.w;
    pos.y += scrollMove;
    pos.y += sin(time + random.x * 20.0) * 0.5 * pow(random.w, 30.0);
    pos.y -= smoothstep(0.8, 1.0, uScroll) * 2.0 * pow(funnel, 5.0);

    pos.x += cos(scrollMove * 0.4) * 1.0;
    pos.z += sin(scrollMove * 0.4) * 1.0;

    vec3 worldPos = vec3(modelMatrix * vec4(pos, 1.0));
    vWorldPos = worldPos;

    pos.x += cos(uLogoPos.y * 0.1 + time * 0.1) * smoothstep(5.0, 3.0, length(worldPos - uLogoPos)) * 4.0 * random.w;
    pos.z += sin(uLogoPos.y * 0.1 + time * 0.1) * smoothstep(5.0, 3.0, length(worldPos - uLogoPos)) * 4.0 * random.w;

    float dist = length(worldPos - cameraPosition);
    vDist = dist;
    vUv = uv;

    vec3 ripplePos = vWorldPos;
    ripplePos += cnoise(ripplePos * 0.15 + time * 0.1) * 1.5;
    float rippleDist = length(ripplePos - uLogoPos);
    vRippleDist = rippleDist;
    float ripple = (0.5 + sin(-time * 0.8 + rippleDist * 0.2 - 1.0) * 0.5);
    //ripple += smoothstep(1.0, 0.0, uPulse);
    ripple = pow(ripple, mix(100.0, 200.0, smoothstep(5.0, 25.0, rippleDist)));
    ripple *= smoothstep(25.0, 15.0, rippleDist);
    ripple = pow(ripple, 2.0);
    vRipple = ripple;
    pos.y += ripple * 0.2 * pow(random.w, 4.0);

    vec3 video = texture2D(tVideo, vec2(0.4) + position.xy * 0.2).rgb;
    vec3 viewDir = normalize(cameraPosition - pos);
    vec3 ray = vec3(0.0, 0.0, 0.0) - pos;
    vec3 rayDir = normalize(ray);
    float u = 0.5 + atan(rayDir.z, rayDir.x) / (2.0 * PI);
    float v = 0.5 - asin(rayDir.y) / PI;
    float intensity = smoothstep(5.0, 2.0, length(ray));
    vLightColor = texture2D(tPointColor, position.xy).rgb;
    vLightColor *= 1.4;//mix(1.0, 3.0, smoothstep(0.5, 0.0, vLightColor.g));
    //vLightColor += ;

    //vLightColor += video * smoothstep(10.0, 2.0, length(vWorldPos-vec3(0.0, mix(30.0, 6.0, uScroll), -5.0))) * 0.2;
    vLightColor = mix(vLightColor, video * mix(0.8, 3.0, pow(random.y, 10.0)), ripple * (0.2 + pow(random.z, 5.0)));
    vLightColor = mix(vLightColor, video, smoothstep(10.0, -10.0, vRippleDist) * 0.2);

    vPos = pos;
    vRandom = random;

    vScale = smoothstep(8.0, 15.0, dist);
    vScale *= 1.0 + (0.5 + sin(time * 5.0 + vRandom.x * 20.0) * 0.5) * 0.2;
    vScale += 1.0 * ripple;
    vScale *= mix(1.0, 3.0, pow(random.x, 50.0));

    vScale *= smoothstep(4.0, 5.0, rippleDist);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (0.06) * DPR * 2.0 * vScale * (1000.0 / length(mvPosition.xyz)) * uSizeBias;
    gl_Position = projectionMatrix * mvPosition;
}

#!SHADER: Fragment

#require(range.glsl)
#require(transformUV.glsl)
#require(simplenoise.glsl)
#require(rgb2hsv.fs)
#require(blendmodes.glsl)
#require(shadows.fs)

void main() {
    vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
    if (length(uv-0.5) > 0.5) discard;
    if (vScale < 0.1) discard;
    if (length(vPos.xz) < 2.5) discard;

    vec3 color = vLightColor;
    color *= 1.0 + vRipple * 0.1;
    //color += vRipple * 0.01;

    vec3 sparkle = vec3(0.4 + sin(time * 3.0 + vRandom.y * 20.0));
    color += sparkle * pow(vRandom.z, 400.0) * vRipple * 0.5;

    vec2 vuv = (uv - vec2(0.5)) / uSizeBias + vec2(0.5);
    vec3 video = texture2D(tVideo, vuv).rgb;
    //video = min(vec3(0.8), video);
    //color = blendSoftLight(color, video, smoothstep(50.0, 0.0, length(vWorldPos-vec3(0.0, 6.0, 0.0))) * 0.8);
    color = blendOverlay(color, video, smoothstep(50.0, 0.0, length(vWorldPos-vec3(0.0, 6.0, 0.0))) * 0.8);
    color = blendOverlay(color, video, 0.4);

    //color = min(vec3(0.9), color);

    float noise = cnoise(vWorldPos*0.05-time*0.2+length(vWorldPos) * 0.05);

    color = rgb2hsv(color);
    color.x += vRipple * 0.05 * vRandom.y - noise * 0.05;
    color.y *= 1.2;
    color.z *= 1.0 + noise * 0.2;
    color = hsv2rgb(color);

    //color *= 1.0 + smoothstep(8.0, 3.0, vRippleDist) * pow((0.5 + sin(time * 5.0 + vRandom.y * 20.0) * 0.5), 5.0) * 5.0;
    //color = min(vec3(0.8), color);

    // Bubble Texture
    vec2 matcapUV = rotateUV(uv, sin(time * 1.0 + vRandom.z * 20.0) * 0.5 + 1.0);
    vec3 matcap = texture2D(tMap, matcapUV).rgb * 2.0;
    //matcap = mix(matcap, vec3(1.0), 0.3 + sin(time + vRandom.x * 20.0) * 0.3);
    color = blendSoftLight(color, matcap, 0.4);
    //color = blendOverlay(color, matcap, 0.2);



    #drawbuffer Color gl_FragColor = vec4(color, 1.0);
    #drawbuffer HomeRefraction gl_FragColor = vec4(color, 1.0);
    // gl_FragColor.rgb *= crange(getShadow(vPos, 0.01), 0.0, 1.0, 0.3, 1.0);
}
