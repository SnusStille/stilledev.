// ActiveTheory Shader: WorkDetailParticleShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES
varying vec4 random;

#!UNIFORMS
uniform sampler2D tPos;
uniform sampler2D tMap;
uniform sampler2D tVideo;
uniform float DPR;
uniform float uSize;
uniform float uSizeBias;

#!VARYINGS
varying vec3 vPos;
varying vec4 vRandom;

#!SHADER: Vertex

#require(range.glsl)

void main() {
    vec4 decodedPos = texture2D(tPos, position.xy);
    vec3 pos = decodedPos.xyz;

    vPos = vec3(modelMatrix * vec4(pos, 1.0));
    vRandom = random;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (0.03 * DPR) * uSize * crange(random.x, 0.0, 1.0, 0.5, 1.5) * (1000.0 / length(mvPosition.xyz)) * uSizeBias;
    gl_Position = projectionMatrix * mvPosition;
}

#!SHADER: Fragment

#require(range.glsl)
#require(transformUV.glsl)
#require(blendmodes.glsl)
#require(rgb2hsv.fs)

void main() {
    vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
    if (length(uv-0.5) > 0.5) discard;

    vec2 uv2;
    uv2.x = crange(vPos.x, -7.0, 7.0, 0.0, 1.0);
    uv2.y = crange(vPos.y, -5.0, 5.0, 0.0, 1.0);

    //uv2.xy += vRandom.xx * 10.0;

    //uv2.x += crange(gl_PointCoord.x, 0.0, 1.0, -0.02, 0.02);
    //uv2.y += crange(gl_PointCoord.y, 0.0, 1.0, 0.02, -0.02);
    
    vec3 color = texture2D(tVideo, uv2).rgb;

    // Bubble Texture
    vec2 matcapUV = rotateUV(uv, sin(time * 1.0 + vRandom.z * 20.0) * 0.5 + 1.0);
    vec3 matcap = texture2D(tMap, matcapUV).rgb * 1.2;
    //matcap = mix(matcap, vec3(1.0), 0.5 + sin(time + vRandom.x * 20.0) * 0.4);
    color = blendSoftLight(color, matcap, 0.8);
    color = blendOverlay(color, matcap, 0.2);
    color += 0.05;

    color = rgb2hsv(color);
    color.y *= 1.4;
    color = hsv2rgb(color);


    //color *= mix(0.0, 1.0, vRandom.w);
    color *= smoothstep(-10.0, 10.0, vPos.z);

    gl_FragColor = vec4(color, 1.0);
}
