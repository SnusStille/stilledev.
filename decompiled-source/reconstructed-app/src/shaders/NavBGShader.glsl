// ActiveTheory Shader: NavBGShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform vec3 uColor;
uniform float uAlpha;
uniform float uScroll;
uniform float uScrollDelta;
uniform float uBottom;
uniform float uDisabled;
uniform float uHeight;
uniform vec3 uUIColor;
uniform float uUIBlend;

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

#require(transformUV.glsl)
#require(simplenoise.glsl)
#require(range.glsl)
#require(rgb2hsv.fs)

float innerRoundedRectangle(vec2 p, vec2 size, float radius, float stepper) {
    vec2 q = abs(p) - size + radius;
    return step(stepper, length(max(q, 0.0)) - radius);
}

void main() {
    vec2 uv = vUv;
    vec4 color = vec4(0.0);

    //float innerClip = step(0.4, abs(uv.x-0.5));
    //innerClip = max(innerClip, step(0.3, abs(uv.y-0.5)));
    
    vec2 innerUV = uv;
    innerUV.y += smoothstep(1.1, 0.0, abs(uv.x-0.5)) * 0.03 * uScrollDelta;

    //innerUV += cnoise(uv*2.0+time*0.2) * 0.01;
    vec2 innerScale = vec2(0.7, uHeight);
    vec2 innerOffset = vec2(1.0, 1.0 + uScrollDelta * 0.03);
    float innerClip = innerRoundedRectangle(scaleUV(innerUV, vec2(0.5, 0.5), innerOffset), innerScale, innerScale.y, 0.0);
    float innerClip2 = innerRoundedRectangle(scaleUV(innerUV, vec2(0.5, 0.5), innerOffset), innerScale, innerScale.y, 0.01);

    vec2 bgUV = scaleUV(innerUV, vec2(1.0, 0.4), vec2(1.0, mix(0.45, 0.57, uBottom) + uScrollDelta * 0.025));

    vec3 rainbow = vec3(0.65, 1.0, 0.9);
    rainbow = rgb2hsv(rainbow);
    rainbow.x += cnoise(-bgUV*0.5-bgUV.y*0.5-time*0.05-uScroll*0.3+length(bgUV-0.2)*0.2) * 0.2;
    rainbow = hsv2rgb(rainbow);

    rainbow = mix(rainbow, mix(uUIColor * 1.2, vec3(1.0), 0.2), uUIBlend * 0.8);

    color = mix(color, vec4(rainbow, 0.5), smoothstep(0.65, abs(uScrollDelta * 0.02) - 0.2, length(bgUV-0.5)));
    color = mix(color, vec4(rainbow, 0.8), smoothstep(0.25, 0.0, length(bgUV-0.5)));
    color = mix(color, vec4(rainbow, 0.3 + abs(uScrollDelta * 0.08)), 1.0-innerClip2);

    vec4 inner = vec4(uColor, 0.7);
    vec2 barUV = scaleUV(vUv, vec2(1.0, 1.0));
    barUV.y -= uScroll * 0.2 - time * 0.02;
    float bars = sin(barUV.x * 500.0) * cnoise(barUV*30.0 + time * 0.2 + abs(barUV.y-0.5) * 4.0);
    color += vec4(mix(rainbow, vec3(1.0), 0.5), step(0.9, bars)) * (abs(uScrollDelta) * 0.05 + 0.2) * innerClip2 * smoothstep(0.7, 0.2, length(bgUV-0.5));

    color = mix(color, inner, 1.0-innerClip);
    color.a *= mix(1.0, 0.1, uDisabled);

    gl_FragColor = color;
    gl_FragColor.a *= uAlpha;
}
