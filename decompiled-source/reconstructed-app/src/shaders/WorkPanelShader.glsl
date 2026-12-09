// ActiveTheory Shader: WorkPanelShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform float uAlpha;
uniform sampler2D tFluid;
uniform sampler2D tFluidMask;

#!VARYINGS
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vWorldPos;

#!SHADER: Vertex

void main() {
    vUv = uv;
    vPos = position;
    vWorldPos = vec3(modelMatrix * vec4(position, 1.0));
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

#!SHADER: Fragment

#require(blendmodes.glsl)
#require(transformUV.glsl)

float roundedBox(vec2 p, vec2 c, float r) {
  return length(max(abs(p-c),0.0))-r;
}

void main() {
    vec2 screenUV = gl_FragCoord.xy / resolution.xy;
    vec2 fluid = texture2D(tFluid, screenUV).xy;
    float fluidMask = smoothstep(0.0, 1.0, texture2D(tFluidMask, screenUV).r);
    float fluidEdge = pow(abs(fluid.x)*0.01, 2.0);

    vec2 uv = vUv;
    
    float rounded = roundedBox(uv, scaleUV(uv, vec2(0.55, 0.6)), 0.505);
    if (rounded > 0.0) discard;

    uv += fluidEdge * 0.1;
    

    vec3 color = texture2D(tMap, uv).rgb * 0.8;
    color *= mix(1.0, 1.6, smoothstep(0.2, 1.0, length(uv-0.5)));

    //color = blendOverlay(color, vec3(0.25), smoothstep(0.0, 2.0, border) + step(0.95, border));
    float alpha = uAlpha;

    alpha *= smoothstep(0.5, 0.0, fluidEdge);

    gl_FragColor = vec4(color * 0.8, alpha * 0.9);
}
