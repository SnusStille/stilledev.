// ActiveTheory Shader: PhysicalShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec2 uv2;
attribute vec3 vdata;
attribute float side;

#!UNIFORMS
uniform sampler2D tVideo;

uniform sampler2D tBaseColor;
uniform sampler2D tMRO;
uniform sampler2D tNormal;
uniform sampler2D tLUT;
uniform sampler2D tFluid;
uniform sampler2D tFluidMask;

uniform sampler2D tEnvDiffuse;
uniform sampler2D tEnvSpecular;

uniform sampler2D tLightmap;
uniform float uUseLightmap;
uniform float uLightmapIntensity;
uniform float uTime;

uniform vec4 uParams;
uniform vec3 uFogColor;

uniform vec3 uTint;
uniform vec2 uTiling;
uniform vec2 uOffset;
uniform vec4 uMRON;
uniform vec2 uEnv;

uniform float uHDR;
uniform float uLightmapAsDiffuse;
uniform float uHold;

uniform float uVisible;
uniform float uRotation;

uniform float uScroll;

uniform vec2 uUVScale;

#!VARYINGS
varying vec2 vUv;
varying vec2 vUv2;
varying vec3 vN;
varying vec3 vV;
varying vec3 vWorldNormal;
varying vec3 vColor;
varying float vFog;
varying float vAngle;
varying float vSide;
varying float vAO;
varying vec3 vFluid;
varying float vFluidMask;
varying float vVisible;

#!SHADER: Vertex
#require(rotation.glsl)

const float LOG2 = 1.442695;

void main() {
    // vec3 ndc = offset.xyz / gl_Position.w; //perspective divide/normalize
    // vec2 viewportCoord = ndc.xy * 0.5 + 0.5; //ndc is -1 to 1 in GL. scale for 0 to 1
    // vec2 viewportPixelCoord = viewportCoord * resolution;

    // vec2 fluidUv = offset.xy * 0.1 + vec2(0.4, 0.5);
    // vec2 fluidUv = offset.xy * 0.1 + vec2(0.4, 0.5);
    // vec2 fluidUv = viewportPixelCoord;
    vUv = position.xy * 0.01 + offset.xy * 0.1 + vec2(0.4, 0.5);

    vec4 screenUv = projectionMatrix * modelViewMatrix * vec4(offset, 1.0);
    screenUv /= screenUv.w;

    // vec3 fluidVel = texture2D(tFluid, fluidUv).rgb;
    // float fluidMag = length(fluidVel);
    vec2 fluidUv = offset.xy * 0.1 + vec2(0.4, 0.5);
    vec3 fluidVel = texture2D(tFluid, screenUv.xy * 0.5 + 0.5).rgb;
    float fluidMask = texture2D(tFluidMask, screenUv.xy * 0.5 + 0.5).r;
    fluidMask = 1.0 - pow(1.0 - fluidMask, 20.2);
    vColor = vec3(fluidMask);

    vFluid = fluidVel;
    vFluidMask = fluidMask;

    vec4 color = texture2D(tVideo, offset.xy * 0.1 + vec2(0.4, 0.5));
    vec3 pos = position;

    float layFlat = 1.0;
    // layFlat = clamp(sin(pow(length(offset), 1.0) * -0.15 + time * 0.2 - 5.0) * 3.0, 0.0, 1.0);
    layFlat = 0.0;
    
    float strength = length(offset) * mix(0.1, 0.2, uHold) + 0.5;

    vec3 axis = cross(normalize(offset), vec3(0.0, 0.0, 1.0));
    float angle = (sin(length(offset * 1.4) - uTime) * 0.5 + 0.5) * 3.14159 + 3.14159;
    angle *= 2.0;

    angle = mix(angle, 0.0, layFlat);
    angle += fluidMask * 3.14 * mix(0.5, 0.2, uHold) * 1.5;
    angle -= fluidVel.x * 0.005 * 3.14 * mix(0.3, 0.7, uHold);
    angle -= fluidVel.y * 0.005 * 3.14 * mix(0.3, 0.7, uHold);


    vVisible = (1.0-uVisible) * length(offset);
    angle += vVisible * - 15.0;

    mat4 m = rotationMatrix(axis, angle);

    float mask = 0.0;


    vec3 off = offset;
    pos -= offset;
    pos *= mix(0.95, 1.0, layFlat);
    pos = (m * vec4(pos.xyz, 1.0)).xyz;
    off.z += (angle * 0.2) * strength - 1.0 * (1.0 - layFlat);
    off.z *= 3.0 * (1.0 - clamp(length(offset * 0.2), 0.0, 1.0));
    pos += off;

    //pos.y += uScroll * angle * 0.1 - 0.5;

    vec3 n = (m * vec4(mix(normal.xyz, normalize(position), 0.1), 0.0)).xyz;
    n = mix(normal, n, strength);
    n = mix(n, vec3(0.0, 0.0, 1.0), layFlat - fluidMask);

    vAO = 1.0 - (dot(normalize(vec3(0.2, 0.0, -1.0)), n) * 0.5 + 0.5);
    vAO = abs(vAO);
    vAO = pow(vAO, 5.0);
    vAO = 1.0 - clamp(vAO, 0.0, 1.0);
    vAO = mix(1.0, vAO, smoothstep(0.0, 0.2, pos.z));

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vec4 modelViewPos = viewMatrix * worldPos;
    gl_Position = projectionMatrix * modelViewPos;

    vec3 worldNormal = mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz) * n;

    vN = n;
    vWorldNormal = worldNormal;
    vV = worldPos.xyz - cameraPosition;
    
    // vUv *= 1.2;
    // vUv = uv;
    vUv2 = uv2;

    vAngle = angle;

    
    float fogDistance = -modelViewPos.z;
    float fogFactor = 0.0021;
    float fogAmount = 1. - exp2(-fogFactor * fogFactor * fogDistance * fogDistance * LOG2);
    fogAmount = clamp(fogAmount, 0., 1.);
    vFog = fogAmount;

    vSide = side;
}

#!SHADER: Fragment
#require(normalmap.glsl)
#require(transformUV.glsl)
#require(blendmodes.glsl)
#require(rgbshift.fs)

const vec2 INV_ATAN = vec2(0.1591, 0.3183);
const float LN2 = 0.6931472;
const float ENV_LODS = 7.0;

vec3 unreal(vec3 x) {
  return x / (x + 0.155) * 1.019;
}

vec3 fresnelSphericalGaussianRoughness(float cosTheta, vec3 F0, float roughness) {
	return F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(2.0, (-5.55473 * cosTheta - 6.98316) * cosTheta);
}

vec2 sampleSphericalMap(vec3 v)
{
    vec2 uv = vec2(atan(v.z, v.x), asin(v.y));
    uv *= INV_ATAN;
    uv += 0.5;

    // match default C4D baked HDRI
    uv.x = fract(uv.x + 0.25 + uParams.y + 0.8 - 0.1);

    return uv;
}

vec4 SRGBtoLinear(vec4 srgb) {
    vec3 linOut = pow(srgb.xyz, vec3(2.2));
    return vec4(linOut, srgb.w);
}

vec3 linearToSRGB(vec3 color) {
    return pow(color, vec3(0.4545454545454545));
}

vec4 RGBMToLinear(vec4 value) {
    float maxRange = 6.0;
    return vec4(value.xyz * value.w * maxRange, 1.0);
}

vec4 autoToLinear(vec4 texel, float uHDR) {
    vec4 color = RGBMToLinear(texel);
    if (uHDR == 0.0) { color = SRGBtoLinear(texel); }
    return color;
}

vec4 getIBLContribution(float NdV, vec4 baseColor, vec4 MRO, vec3 R, vec3 V, vec3 N, sampler2D tLUT, sampler2D tEnvDiffuse, sampler2D tEnvSpecular) {
    float metallic = clamp(MRO.x + uMRON.x - 1.0, 0.0, 1.0);
    float roughness = clamp(MRO.y + uMRON.y - 1.0, 0.0, 1.0);
    float ao = mix(1.0, MRO.z, uMRON.z);

    vec2 lutUV = vec2(NdV, roughness);
    vec2 diffuseUV = sampleSphericalMap(N);

    vec3 brdf = SRGBtoLinear(texture2D(tLUT, lutUV)).rgb;
    vec3 diffuse = autoToLinear( texture2D(tEnvDiffuse, diffuseUV ), uHDR).rgb;

    vec3 lightmap = vec3(1.0);

    if (uUseLightmap > 0.0) {
        lightmap = texture2D(tLightmap, vUv2).rgb;
        lightmap.rgb = pow(lightmap.rgb, vec3(2.2));
        diffuse.rgb *= lightmap.rgb;
    }

    diffuse *= baseColor.rgb;

    float level = floor(roughness * ENV_LODS);
    vec2 specUV = sampleSphericalMap(R);

    specUV.y /= 2.0;
    specUV /= pow(2.0, level);
    specUV.y += 1.0 - exp(-LN2 * level);

    vec3 specular = autoToLinear(texture2D(tEnvSpecular, specUV), uHDR).rgb;

    // fake stronger specular highlight
    specular += pow(specular, vec3(2.2)) * uEnv.y;

    if (uUseLightmap > 0.0) {
        specular *= lightmap;
    }

    vec3 F0 = vec3(0.01);
    F0 = mix(F0, baseColor.rgb, metallic);

    vec3 F = fresnelSphericalGaussianRoughness(NdV, F0, roughness);

    vec3 diffuseContrib = 1.0 - F;
    specular = specular.rgb * (F);

    diffuseContrib *= 1.0 - metallic;

    float alpha = baseColor.a;

    return vec4((diffuseContrib * diffuse + specular) * ao * uEnv.x, alpha);
}

void main() {
    vec2 uv = vUv;
    vec3 N = vWorldNormal;
    vec3 V = normalize(vV);
    vec3 worldNormal = unpackNormal(V, N, tNormal, uMRON.w, 1.0, uv).xyz;
    vec3 R = reflect(V, worldNormal);
    float NdV = abs(dot(worldNormal, V));

    vec4 MRO = texture2D(tMRO, uv);
    MRO.r = mix(0.8, 0.6, uHold);
    vec4 baseColor = texture2D(tBaseColor, uv);

    vec2 videoUV = scaleUV(uv, uParams.xy, uParams.zw);
    //videoUV.x += 0.2;
    videoUV.xy += vFluid.xy * 0.005 * vFluidMask;
    videoUV = scaleUV(videoUV, vec2(1.1 + sin(time) * 0.1));

    vec3 videoColor = texture2D(tVideo, videoUV).rgb;

    //videoColor *= mix(1.0, 0.7, smoothstep(0.5, 0.1, length(scaleUV(videoUV, vec2(1.0, 1.5))-0.5)));

    baseColor.rgb = videoColor * 1.0;
    baseColor = SRGBtoLinear(baseColor);

    baseColor += vFluid.x * 0.001;
    
    vec4 color = getIBLContribution(NdV, baseColor, MRO, R, V, worldNormal, tLUT, tEnvDiffuse, tEnvSpecular);
    color.rgb = pow(color.rgb, vec3(0.45454545));
    // color.rgb = mix(color.rgb, uFogColor, vFog);

    vec4 outputColor = color;
    outputColor.rgb += vColor * color.rgb * mix(0.1, 0.2, uHold);
    outputColor.a = 1.0;


    //outputColor.rgb = blendSoftLight(outputColor.rgb, videoColor, 0.5);
    //outputColor.rgb = blendOverlay(outputColor.rgb, videoColor, 0.8);
    //outputColor.rgb = blendAdd(outputColor.rgb, videoColor, mix(0.2, 0.2, uHold));
    //outputColor.rgb = mix(outputColor.rgb, pow(outputColor.rgb, vec3(1.1)), uHold);

    //outputColor.rgb = pow(vec3(0.05) + outputColor.rgb * 0.5, vec3(1.2));

    outputColor.rgb *= (1.0-vVisible);
    outputColor.rgb = pow(outputColor.rgb*1.2, vec3(1.5));

    #drawbuffer Color gl_FragColor = outputColor;
    #drawbuffer Refraction gl_FragColor = outputColor;
}
