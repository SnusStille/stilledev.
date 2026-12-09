// ActiveTheory Shader: FloorShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec2 uv2;

#!UNIFORMS
uniform sampler2D tLightmap;
uniform sampler2D tMirrorReflection;
uniform mat4 uMirrorMatrix;
uniform float uMirrorStrength;
uniform float uDistortStrength;
uniform sampler2D tLightReflection;
uniform vec2 uRUVOffset;
uniform float uRUVScale;

#!VARYINGS
varying vec2 vUv2;
varying vec4 vMirrorCoord;
varying vec3 vWorldPos;

#!SHADER: Vertex

#require(fbr.vs)

void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vMirrorCoord = uMirrorMatrix * worldPos;
    vWorldPos = worldPos.xyz;

    setupFBR(position);
    vUv2 = uv2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(fbr.fs)
#require(radialblur.fs)
#require(luma.fs)
#require(simplenoise.glsl)
#require(range.glsl)
#require(transformUV.glsl)

void main() {
    gl_FragColor = vec4(getFBR(vec3(1.0)), 1.0);
    gl_FragColor.rgb *= crange(getNoise(vUv, time), 0.0, 1.0, 0.5, 1.0);

    vec3 mro = texture2D(tMRO, vUv).rgb;
    vec3 normal = texture2D(tNormal, vUv).rgb;

    vec2 mirrorUV = vMirrorCoord.xy / vMirrorCoord.w;
    mirrorUV += crange(normal.xy, vec2(0.0), vec2(1.0), vec2(-1.0), vec2(1.0)) * uDistortStrength;

    float strength = crange(mro.y, 0.6, 0.7, 0.0, 1.0);
    vec3 reflectionColor = radialBlur(tMirrorReflection, mirrorUV, 15.0 * strength, 5.0) * uMirrorStrength;
    gl_FragColor.rgb += reflectionColor;

    vec3 lightmap = texture2D(tLightmap, vUv2).rgb;
    float lighting = lightmap.g;
    float ao = lightmap.r;
    gl_FragColor.rgb *= ao;
    gl_FragColor.rgb += lighting * 0.15;

    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    vec3 viewProjection = viewDir - dot(viewDir, vNormal) * vNormal;
    float maxViewSkew = radians(30.0);
    vec2 viewSkew;
    viewSkew.x = clamp(viewProjection.x / maxViewSkew, -1.0, 1.0);
    viewSkew.y = -clamp(viewProjection.y / maxViewSkew, -1.0, 1.0);

    vec2 ruv = scaleUV(vUv, vec2(0.2 * uRUVScale));
    ruv += uRUVOffset + (viewSkew*0.2);

    gl_FragColor.rgb += texture2D(tLightReflection, ruv).rgb * 0.5 * crange(strength, 0.0, 1.0, 0.5, 1.0);

    // gl_FragColor = texture2D(tLightReflection, ruv);
}
