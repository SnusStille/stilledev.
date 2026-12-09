// ActiveTheory Shader: ChainShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tBaseColor;
uniform sampler2D tRefraction;
uniform vec2 uReflection;
uniform float uScroll;

#!VARYINGS
varying vec3 vCameraPos;
varying vec4 vWorldPos;
varying float vDist;

#!SHADER: Vertex

#require(fbr.vs)

void main() {
    vec3 pos = position;
    pos.y -= 17.0 * uScroll;
    pos.x -= cos(-pos.y * 0.4) * 1.1;
    pos.z -= sin(-pos.y * 0.4) * 1.1;

    setupFBR(pos);
    vNormal = normalMatrix * normal;
    vCameraPos = cameraPosition;
    vWorldPos = modelMatrix * vec4(pos, 1.0);
    vDist = length(vWorldPos.xyz - cameraPosition);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(fbr.fs)
#require(rgb2hsv.fs)
#require(transformUV.glsl)

void main() {
    vec3 baseColor = texture2D(tBaseColor, vUv).rgb;
    vec3 color = getFBR(baseColor, vUv);

    vec3 normal = unpackNormalFBR(vEyePos, vWorldNormal, tNormal, uNormalStrength, 1.0, vUv);

    normal.y -= vWorldPos.y * 0.05;

    vec2 screenuv = gl_FragCoord.xy / resolution;
    screenuv += normal.xy * 0.1 * uReflection.x;

    color += texture2D(tRefraction, screenuv).rgb * uReflection.y;

    color *= mix(0.4, 1.2, smoothstep(18.0, 4.0, vDist));

    color = pow(color, vec3(1.5));

    #drawbuffer Color gl_FragColor = vec4(color, 1.0);
    #drawbuffer WorkRefraction gl_FragColor = vec4(color, 1.0);
}
