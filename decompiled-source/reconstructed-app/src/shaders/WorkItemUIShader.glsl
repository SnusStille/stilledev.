// ActiveTheory Shader: WorkItemUIShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform float uAlpha;
uniform vec3 uColor;
uniform float uHover;
uniform float uCamDistance;

#!VARYINGS
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vWorldPos;
varying vec3 vCameraPos;
varying vec3 vViewDir;

#!SHADER: Vertex

void main() {
    vUv = uv;
    vec3 pos = position;

    pos.z += 0.1 + smoothstep(1.0, 0.0, abs(vUv.x-0.5)) * 0.3 + uHover * 0.2;

    pos.y -= (-0.5 + vUv.x) * 0.42;
    vPos = pos;
    vWorldPos = vec3(modelMatrix * vec4(pos, 1.0));
    vCameraPos = cameraPosition;
        vViewDir = -vec3(modelViewMatrix * vec4(pos, 1.0));

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}

#!SHADER: Fragment

#require(transformUV.glsl)
#require(range.glsl)
#require(rgbshift.fs)
#require(rgb2hsv.fs)


void main() {
    vec2 uv = scaleUV(vUv, vec2(0.42, 1.0));
    uv = scaleUV(uv, vec2(1.15));

    //uv += fract(uv.y * 20.0) * smoothstep(1.0, 0.0, length(vWorldPos-vCameraPos));
    //uv.x += length(vWorldPos.x-vCameraPos.x);

    uv.y -= (-0.5 + uv.x) * 0.15;
    uv.x -= (0.5 - vViewDir.x) * 0.1;
    uv.y += 0.02;

    float edges = smoothstep(0.9 + uHover * 1.0, 7.0, abs(vViewDir.x-0.5));
    uv.x += fract(uv.x * 15.0) * edges;
    uv.y -= uv.y * vViewDir.x * 0.15 * edges;

    vec3 color = getRGB(tMap, uv, radians(180.0), 0.001 - edges * 0.15).rgb;
    color *= smoothstep(0.5, 0.4, abs(uv.x-0.5));
    color *= smoothstep(0.5, 0.4, abs(uv.y-0.5));


    vec3 base = rgb2hsv(uColor);

    vec3 color2 = rgb2hsv(color);
    color2.x = color2.x * 0.1 + base.x - 0.25;
    color2.y *= base.y;
    color2 = hsv2rgb(color2);
    

    color = mix(color, color2, 0.05);

    vec2 lineUV = vUv;
    lineUV.y -= (-0.5 + uv.x) * 0.05;
    lineUV.x -= (0.5 - vViewDir.x) * 0.05;

    //color *= smoothstep(0.15, 0.3, abs(edges-0.5));

    // float lines = smoothstep(0.01, 0.0, abs(fract(lineUV.y*7.0)-0.5));
    // lines *= pow(0.5 + sin(lineUV.y * 10.0 + vViewDir.x * 2.0 - time * 2.0) * 0.5, 4.0);
    // lines *= smoothstep(0.5, 0.4, abs(lineUV.x - 0.5));
    // lines *= smoothstep(0.5, 0.0, abs(lineUV.y - 0.5));
    // color += vec3(lines) * 0.4;

    // color *= 0.2;

    color *= crange(uCamDistance, 5.0, 6.0, 1.0, 0.0);
    
    gl_FragColor = vec4(color * mix(0.65, 0.9, uHover), 1.0);
}
