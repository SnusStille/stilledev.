// ActiveTheory Shader: WallShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
attribute vec2 uv2;

#!UNIFORMS
uniform sampler2D tLightmap;
uniform sampler2D tLightReflection;
uniform vec2 uRUVOffset;
uniform float uRUVScale;

#!VARYINGS
varying vec2 vUv;
varying vec2 vUv2;
varying vec3 vONormal;
varying vec3 vWorldPos;

#!SHADER: Vertex

#require(fbr.vs)

void main() {
    vWorldPos = vec3(modelMatrix * vec4(position, 1.0));
    vUv2 = uv2;
    vUv = uv;
    vONormal = normal;
    setupFBR(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(fbr.fs)
#require(simplenoise.glsl)
#require(range.glsl)
#require(transformUV.glsl)

vec3 calculateFixedReflection(vec3 surfacePosition, vec3 lightPosition, vec3 surfaceNormal) {
    // Calculate the vector from the surface to the light source
    vec3 toLight = normalize(lightPosition - surfacePosition);

    // Reflect this vector around the surface normal
    vec3 reflected = reflect(-toLight, surfaceNormal);

    // Return the reflected vector, which will remain constant as long as the light position
    // and surface normal don't change, even if the camera moves
    return reflected;
}

void main() {
    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    vec3 viewProjection = viewDir - dot(viewDir, vNormal) * vNormal;
    float maxViewSkew = radians(30.0);
    vec2 viewSkew;
    viewSkew.y = clamp(viewProjection.y / maxViewSkew, -1.0, 1.0);
    
    vec2 ruvscale = vec2(0.2 * uRUVScale);
    ruvscale.y += crange(viewSkew.y, -1.0, 1.0, 0.0, 1.0);
    vec2 ruv = scaleUV(vUv, ruvscale);
    ruv += uRUVOffset;

    vec3 mro = texture2D(tMRO, vUv).rgb;
    vec3 color = getFBR(vec3(1.0));

    vec3 lightmap = texture2D(tLightmap, vUv2).rgb;
    float lighting = lightmap.g;
    float ao = lightmap.r * 2.2;
    color *= ao;
    color += lighting * 0.25 * crange(mro.y, 0.6, 0.7, 0.8, 1.0);

    //gl_FragColor.rgb *= crange(getNoise(vUv, time), 0.0, 1.0, 0.5, 1.0);
    
    if (vONormal.z > 0.9) {
        color += texture2D(tLightReflection, ruv).rgb * crange(mro.y, 0.6, 0.7, 0.5, 1.0) * 0.025;
    }

    color *= 0.7;


    gl_FragColor = vec4(color, 1.0);
}
