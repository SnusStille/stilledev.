// ActiveTheory Shader: WorkDetailCube.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tRefraction;
uniform sampler2D tPrevFrame;
uniform sampler2D tEnv;
uniform sampler2D tNormal; //repeat
uniform float uFresnelPow; //js {value: 1}
uniform float uDistortStrength; //js {value: 1}
uniform float uRefractionRatio; //js {value: 1}
uniform float uNormalScale; //js {value: 1}
uniform float uSideReflection; //js {value: 0.2}
uniform float uParticleDarken; //js {value: 0.3}
uniform vec3 uColor; //js {value: new Color('#ff0000') }
uniform sampler2D tFluid;
uniform sampler2D tFluidMask;

#!VARYINGS
varying vec2 vUv;
varying float vSide;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vReflection;
varying vec3 vRefraction;
varying vec3 vPos;
varying vec2 vMUV;
varying vec3 vONormal;

#!SHADER: Vertex

#require(refl.vs)
#require(matcap.vs)

void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);

    vUv = uv;
    vReflection = reflection(worldPos);
    vRefraction = refraction(worldPos * 10.0, uRefractionRatio);
    vONormal = normal;

    vPos = position;
    vWorldPos = worldPos.xyz;
    vNormal = normalMatrix * normal;
    vViewDir = -vec3(modelViewMatrix * vec4(position, 1.0));
    vMUV = reflectMatcap(position, modelMatrix, normal);

    vSide = clamp(abs(normal.x) + abs(normal.y), 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(radialblur.fs)
#require(range.glsl)
#require(simplenoise.glsl)
#require(fresnel.glsl)
#require(eases.glsl)
#require(refl.fs)
#require(rgbshift.fs)
#require(normalmap.glsl)
#require(matcap.vs)
#require(blendmodes.glsl)
#require(transformUV.glsl)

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
    vec2 screenUV = gl_FragCoord.xy / resolution.xy;
    vec2 fluid = texture2D(tFluid, screenUV).xy;
    float fluidMask = smoothstep(0.0, 1.0, texture2D(tFluidMask, screenUV).r);
    float fluidEdge = pow(abs(fluid.x)*0.01, 2.0);

    float normalScale = mix(1.0, 1.0, vSide) * uNormalScale * 1.0;
    vec2 normalUV = vUv * normalScale;
    //normalUV += fluidEdge * 0.5;
    vec3 normal = crange(texture2D(tNormal, vUv * normalScale).rgb, vec3(0.0), vec3(1.0), vec3(-1.0), vec3(1.0));

    vec2 ruv = gl_FragCoord.xy / resolution;

    float frostedStrength = smoothstep(-0.2, 0.6, length(screenUV-0.5));
    frostedStrength *= 2.0 + cnoise(screenUV * 0.8 + time * 0.5) * 1.0;

    ruv += 0.04 * normal.xy * uDistortStrength * smoothstep(0.2, 0.0, fluidEdge) * frostedStrength;
    vec3 refraction = texture2D(tRefraction, ruv).rgb * uParticleDarken;

    vec4 color = vec4(vec3(0.0), 1.0);
    color.rgb += refraction * 0.7;
    //color += envColorEquiRGB(tEnv, vRefraction, 0.2, 0.5) * 0.1;
    // color.rgb += vSide * 0.01;
    // color.rgb += (1.0 - vSide) * 0.05;

    vec2 squareUV = scaleUV(screenUV, vec2(1.0, resolution.x/resolution.y));
    squareUV = scaleUV(squareUV, vec2(1.2, 0.7));
    color.rgb *= mix(mix(0.3, 1.0, smoothstep(0.2, 0.45, length(squareUV-0.5))), 1.0, smoothstep(0.0, 0.2, fluidEdge));

    if (vSide > 0.5) {
        vec2 ruv2 = gl_FragCoord.xy / resolution;

        if (vONormal.x < 0.0) ruv2.x = crange(vPos.z, 0.5, -0.5, 0.5, 0.0);
        else if (vONormal.x > 0.0) ruv2.x = crange(vPos.z, 0.5, -0.5, 0.5, 1.0);
        else if (vONormal.y > 0.0) ruv2.y = crange(vPos.z, 0.5, -0.5, 0.5, 1.0);
        else if (vONormal.y < 0.0) ruv2.y = crange(vPos.z, 0.5, -0.5, 0.5, 0.0);
        // ruv2 += 0.1 * normal.xy * uDistortStrength;
        ruv2 += 0.1 * normal.xy * uDistortStrength * (1.0-fluidEdge);
        ruv2 += fluidEdge * 0.1;
       color.rgb = mix(color.rgb, texture2D(tPrevFrame, ruv2).rgb, 0.4 * (1.0-fluidMask));
    }

    color.rgb *= clamp(crange(vPos.x, 0.45, 0.5, 1.0, 0.0) * crange(vPos.x, -0.45, -0.5, 1.0, 0.0) + 
                (crange(vPos.y, 0.45, 0.5, 1.0, 0.0) * crange(vPos.y, -0.45, -0.5, 1.0, 0.0)), 0.5, 1.0);

    color.rgb *= 1.0 + fluidEdge * 0.2;

    //color.rgb = blendOverlay(color.rgb, uColor, mix(0.6, 0.2, fluidEdge));

    gl_FragColor = color;
}
