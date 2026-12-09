// ActiveTheory Shader: TreeWaterShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tWaterNormal;
uniform sampler2D tVideo;
uniform float uSpeed; 
uniform float uScale;
uniform float uWaterUVStrength;
uniform float uMouseUVStrength;
uniform float uBrightness;
uniform sampler2D tMirrorReflection;
uniform mat4 uMirrorMatrix;

#!VARYINGS
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vMirrorCoord;

#!SHADER: Vertex

#require(fbr.vs)

void main() {
    vUv = uv;
    vec3 pos = position;
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    setupFBR(pos);
    vMirrorCoord = uMirrorMatrix * worldPos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(waternormals.fs)
#require(fbr.fs)
#require(transformUV.glsl)

void main() {
    vec2 uv = vMirrorCoord.xy / vMirrorCoord.w;

    vec3 normal = getWaterNormal(tWaterNormal, vUv, uSpeed*0.05, uScale * 0.8);
    uv -= normal.xy * 0.015 * uWaterUVStrength;
    uv.y -= 0.04;

    vec3 baseColor = texture2D(tMirrorReflection, uv).rgb * uBrightness;
    vec3 color = getFBR(baseColor, vec2(1.0), normal);

    color = mix(color, baseColor * 0.8, 0.2);
    color *= 0.9;
    //color += 


    // vec3 video = texture2D(tVideo, scaleUV(vUv, vec2(20.0))).rgb;
    // color *= video;



    gl_FragColor = vec4(color, 1.0);
}
