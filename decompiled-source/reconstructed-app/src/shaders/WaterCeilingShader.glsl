// ActiveTheory Shader: WaterCeilingShader.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform sampler2D tVideo;
uniform float uAlpha;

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

#require(range.glsl)
#require(simplenoise.glsl)
#require(transformUV.glsl)
#require(blendmodes.glsl)
#require(rgb2hsv.fs)
#require(luma.fs)

void main() {
    vec2 uv = scaleUV(vUv, vec2(0.1));
    //uv += cnoise(uv * 5.0 + time * 0.1 ) * 0.02;
    //uv += cnoise(uv * 1.0 - time * 0.1 ) * 0.04;
    vec4 color = texture2D(tMap, uv);

    vec3 hsl = rgb2hsv(color.rgb);
    hsl.x -= length(vUv-0.5) * 0.2;
    hsl.y *= 0.5;
    //hsl.z = pow(hsl.z, 1.5);

    color.rgb = hsv2rgb(hsl);

    color.rgb *= smoothstep(0.45, 0.0, length(vUv-0.5));
    vec3 video = texture2D(tVideo, scaleUV(vUv, vec2(0.4))).rgb;
    color.rgb = blendOverlay(color.rgb, video, 0.3);

    color.rgb = pow(color.rgb, vec3(2.2));
    //color.rgb *= 1.0 + cnoise(uv*0.5 + length(vUv-0.5) * 5.0 - time * 0.3) * 0.8;


    //if (rgb2hsv(color.rgb).z > 0.5 + sin(time - length(vWorldPos) * 5.0) * 0.1) discard;

    color.a *= uAlpha;
    
    #drawbuffer Color gl_FragColor = color;
    #drawbuffer CleanroomVolumetricLight gl_FragColor = mix(color, vec4(0.0), 1.0 - smoothstep(0.2, 0.5, luma(color.rgb)));
}
