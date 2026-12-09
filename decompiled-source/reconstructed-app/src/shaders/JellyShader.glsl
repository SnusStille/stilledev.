// ActiveTheory Shader: JellyShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform sampler2D tMatcap;
uniform sampler2D tVideo;
uniform sampler2D tRefraction;
uniform vec2 uReflection;
uniform float uScroll;
uniform float uDirection;
uniform vec2 uMouse;

#!VARYINGS
varying vec3 vCameraPos;
varying vec3 vViewDir;
varying vec4 vWorldPos;
varying float vDist;
varying float vMouse;

#!SHADER: Vertex

#require(fbr.vs)
#require(simplenoise.glsl)

void main() {
    vec3 pos = position;

    pos.y += cnoise(pos * vec3(0.1, 0.5, 0.1) * 0.8 + time * 0.5 * 0.35) * 0.6;

    pos.x += sin(pos.y + time * 0.1 + uScroll) * 0.1;
    pos.z += cos(pos.y + time * 0.1 + uScroll) * 0.1;

    pos.x += sin(pos.y * 0.04 + time * 0.2) * 1.0;
    pos.z += cos(pos.y * 0.04 + time * 0.2) * 1.0;

    // pos.x += sin(pos.y * 0.04 + time * 0.1) * 5.0;
    // pos.z += cos(pos.y * 0.04 + time * 0.1) * 5.0;
    vWorldPos = modelMatrix * vec4(pos, 1.0);

    vMouse = smoothstep(2.0, 1.0, length(pos.xy-uMouse));

    setupFBR(pos);
    vNormal = normalMatrix * normal;
    vCameraPos = cameraPosition;
    vDist = length(vWorldPos.xyz - cameraPosition);
    vViewDir = -vec3(modelViewMatrix * vec4(pos, 1.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(fbr.fs)
#require(rgb2hsv.fs)
#require(transformUV.glsl)
#require(blendmodes.glsl)
#require(fresnel.glsl)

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
    vec3 baseColor = texture2D(tMap, vUv).rgb;
    vec3 color = getFBR(baseColor, vUv);
    vec3 normal = unpackNormalFBR(vEyePos, vWorldNormal, tNormal, uNormalStrength, 1.0, vUv);
    //normal.y -= vWorldPos.y * 0.01;

    vec2 screenuv = gl_FragCoord.xy / resolution;
        screenuv.y = mix(1.0-screenuv.y, screenuv.y, uDirection);
    screenuv.x = mix(1.0-screenuv.x, screenuv.x, uDirection);

    screenuv += normal.xy * 0.01 * uReflection.x;


    float f = pow(getFresnel(vNormal + normal * 0.02, vViewDir, 1.0), 5.0);
    
    color += f * texture2D(tVideo, vUv + normal.xy * 0.1).rgb * 0.9;
    color += texture2D(tRefraction, screenuv).rgb * uReflection.y;
    color = blendSoftLight(color, vec3(1.0), 1.0);
    color = pow(color * 1.5, vec3(1.8));

    color = mix(color, vec3(1.0), vMouse);

    gl_FragColor = vec4(color, 1.0);
}
