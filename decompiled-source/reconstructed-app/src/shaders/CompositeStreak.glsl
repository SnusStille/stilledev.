// ActiveTheory Shader: CompositeStreak.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tHigh;
uniform sampler2D tDown;
uniform sampler2D tPrefiltered;

uniform vec3 uStreakColor;
uniform float uStreakIntensity;
uniform float uGlowIntensity;
uniform bool uDebugHalo;
uniform float uFlareIntensity;
uniform float uAspectCorrection;
uniform float uHaloChroma;
uniform float uHaloScale;
uniform float uRotateStreak;
uniform float uHaloSoftness;
uniform float uHaloRotateSrc;
uniform float uHaloConstant;
uniform vec3 uHaloColor;
uniform vec4 uHaloRing;


#!VARYINGS
varying vec2 vUv;

#!SHADER: Vertex
void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
}

#!SHADER: Fragment

#require(transformUV.glsl)

#define PI 3.1415926

float createRingSDF(vec2 uv, vec2 center, float scale, float innerRadius, float outerRadius, float smoothness) {
    // Scale the UV coordinates
    vec2 scaledUV = (uv - center) * scale;

    // Calculate the distance from the center
    float dist = distance(vec2(0.0), scaledUV);

    // Apply smoothstep for the outer and inner edges of the ring
    float outerEdge = smoothstep(outerRadius - smoothness, outerRadius, dist);
    float innerEdge = smoothstep(innerRadius, innerRadius + smoothness, dist);

    // Create the ring by subtracting the inner edge from the outer edge
    return outerEdge - innerEdge;
}

vec2 getSpriteUVForAtlasIndex(vec2 uv, float index, vec2 atlasSize, vec2 spriteSize) {
    vec2 spriteIndex = vec2(mod(index, atlasSize.x), floor(index / atlasSize.x));
    vec2 spriteUV = uv * spriteSize + spriteIndex * spriteSize;
    return spriteUV;
}

void main() {

    vec2 uv = vUv;

    //rotate the uv but compensate for aspect ratio
    uv = rotateUV(uv, uRotateStreak);

    vec3 c3 = (texture2D(tHigh, uv).rgb) * uStreakIntensity * uStreakColor;
    
    vec3 down = texture2D(tDown, uv).rgb * uStreakColor * uGlowIntensity;

    vec2 haloUV = uv;
    haloUV = rotateUV(haloUV, -(uRotateStreak + uHaloRotateSrc));
    haloUV.x -= 0.5;
    haloUV.x *= mix( 1.0, resolution.x / resolution.y, uAspectCorrection);
    haloUV.x += 0.5;

    vec2 haloVec = normalize( vec2(0.5) - haloUV ) * uHaloScale;

    vec2 aspectUV = vUv;
    aspectUV.x -= 0.5;
    aspectUV.x *= mix( 1.0, resolution.x / resolution.y, uAspectCorrection);
    aspectUV.x += 0.5;

    vec2 haloWarpUV = aspectUV + haloVec;
    haloWarpUV.x = 1.0 - haloWarpUV.x;

    haloWarpUV = scaleUV( haloWarpUV, vec2(1.0 + uHaloSoftness) );

    float haloMask = createRingSDF(aspectUV, vec2(0.5), uHaloRing.x, uHaloRing.y, uHaloRing.z, uHaloRing.w);

    vec2 haloWarpUVR = haloWarpUV + vec2(uHaloChroma, uHaloChroma);
    vec2 haloWarpUVG = haloWarpUV;
    vec2 haloWarpUVB = haloWarpUV - vec2(uHaloChroma, uHaloChroma);

    float haloR = texture2D(tPrefiltered, haloWarpUVR).r * haloMask;
    float haloG = texture2D(tPrefiltered, haloWarpUVG).g * haloMask;
    float haloB = texture2D(tPrefiltered, haloWarpUVB).b * haloMask;

    vec3 halo = vec3(haloR, haloG, haloB) * uHaloColor * uFlareIntensity;

    vec3 streaks = c3 + down;

    vec3 col = streaks + halo;

    float debugHalo = float(uDebugHalo);
    col = mix(col, vec3(haloMask), debugHalo);

    float constantHaloMaskR = createRingSDF(aspectUV, vec2(0.5), uHaloRing.x * 1.05, uHaloRing.y, uHaloRing.z, uHaloRing.w);
    float constantHaloMaskG = createRingSDF(aspectUV, vec2(0.5), uHaloRing.x, uHaloRing.y, uHaloRing.z, uHaloRing.w);
    float constantHaloMaskB = createRingSDF(aspectUV, vec2(0.5), uHaloRing.x * 0.98, uHaloRing.y, uHaloRing.z, uHaloRing.w);

    vec3 constantMask = vec3(constantHaloMaskR, constantHaloMaskG, constantHaloMaskB) * uHaloConstant;
    constantMask *= vec3(1.0) - halo;

    gl_FragColor = vec4( col + constantMask, 1.0 );
    
}
