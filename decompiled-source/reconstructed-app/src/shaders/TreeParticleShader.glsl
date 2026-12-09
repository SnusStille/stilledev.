// ActiveTheory Shader: TreeParticleShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec4 random;

#!UNIFORMS
uniform sampler2D tPos;
uniform sampler2D tLightTexture;
uniform sampler2D tPointColor;
uniform sampler2D tMap;
uniform vec3 uLightPos;
uniform vec3 uTint;
uniform float DPR;
uniform float uScroll;

#!VARYINGS
varying vec3 vLightColor;
varying vec3 vPos;
varying vec4 vRandom;
varying float vScale;
varying float vDist;
varying float vRipple;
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

    // pos.x += 1.0;
    // pos.z -= 0.5;

    // float offset = (1.0 - uScroll) * pow(random.x, 100.0) * 50.0;
    // offset *= (0.8 + sin(pos.y * 0.2 + time * 0.02 + uScroll + random.z * 2.0) * 0.2);
    // pos.y += offset;

    // float radius = mix(0.5, 3.0, pow(random.w, 2.0));
    // //pos.x += cos(pos.y * 0.6) * offset * radius * random.w;
    // //pos.z += sin(pos.y * 0.6) * offset * radius * random.w;

    // pos.x -= cos(pos.y * 0.5) * 12.0 * step(0.98, random.y);
    // pos.z -= sin(pos.y * 0.5) * 12.0 * step(0.98, random.y);

    // pos.y -= pow(uScroll, 2.0) * 30.0 * pow(random.w, 40.0);


    vec3 worldPos = vec3(modelMatrix * vec4(pos, 1.0));
    vWorldPos = worldPos;

    float dist = length(worldPos - cameraPosition);
    vDist = dist;
    vUv = uv;

    vRipple = 0.0;//0.5 + sin(length(vWorldPos.xz) * 2.0) * 0.5;

    vec3 viewDir = normalize(cameraPosition - pos);
    vec3 ray = vec3(0.0, 0.0, 0.0) - pos;
    vec3 rayDir = normalize(ray);
    float u = 0.5 + atan(rayDir.z, rayDir.x) / (2.0 * PI);
    float v = 0.5 - asin(rayDir.y) / PI;
    float intensity = smoothstep(5.0, 2.0, length(ray));
    vLightColor = texture2D(tPointColor, position.xy).rgb;
    //vLightColor += ;

    vPos = pos;
    vRandom = random;

    vScale = smoothstep(3.0, 15.0, dist);
    vScale *= 1.0 + (0.5 + sin(time * 5.0 + vRandom.x * 20.0) * 0.5) * 0.5;
    vScale *= mix(0.5, 1.5, random.z);
    vScale *= mix(1.0, 3.0, vRipple);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (0.05) * DPR * 2.0 * vScale * (1000.0 / length(mvPosition.xyz));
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

    vec3 color = vLightColor;
    color *= 1.0 + vRipple * 0.5;
    //color += vRipple * 0.01;

    vec3 sparkle = vec3(0.4 + sin(time * 3.0 + vRandom.y * 20.0));
    color += sparkle * pow(vRandom.z, 200.0) * vRipple * 0.5;
    color = min(vec3(0.9), color);

    float noise = cnoise(vWorldPos*0.5-time*0.2+length(vWorldPos) * 0.05);

    // Bubble Texture
    vec2 matcapUV = rotateUV(uv, sin(time * 1.0 + vRandom.z * 20.0) * 0.5 + 1.0);
    vec3 matcap = texture2D(tMap, matcapUV).rgb * 2.0;
    // matcap = mix(matcap, vec3(1.0), 0.5 + sin(time + vRandom.x * 20.0) * 0.4);
    color = blendSoftLight(color, matcap, 0.5);
    color = blendOverlay(color, matcap, 0.1);

    color = rgb2hsv(color);
    color.x += noise * 0.05;
    color = hsv2rgb(color);

    #drawbuffer Color gl_FragColor = vec4(color, 1.0);
    #drawbuffer WorkRefraction gl_FragColor = vec4(color, 1.0);
    // gl_FragColor.rgb *= crange(getShadow(vPos, 0.01), 0.0, 1.0, 0.3, 1.0);
}
