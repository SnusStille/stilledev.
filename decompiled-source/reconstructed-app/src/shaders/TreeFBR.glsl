// ActiveTheory Shader: TreeFBR.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tBaseColor;
uniform sampler2D tVideo;
uniform float uWobble;
uniform float uScroll;

#!VARYINGS
varying vec3 vWorldPos;

#!SHADER: Vertex

#require(fbr.vs)

void main() {
    vec3 pos = position;
    setupFBR(position);
    vWorldPos = vec3(modelMatrix * vec4(pos, 1.0));

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    
}

#!SHADER: Fragment

#require(fbr.fs)
#require(rgb2hsv.fs)
#require(transformUV.glsl)
#require(blendmodes.glsl)

void main() {
    vec3 baseColor = texture2D(tBaseColor, vUv).rgb;

    vec3 color = getFBR(baseColor, vUv);
    vec3 video = texture2D(tVideo, (vWorldPos.xz * 0.025) + vec2(0.5)).rgb;

    color = rgb2hsv(color);
    video = rgb2hsv(video);
    //color.x *= 0.1;
    //color.x = color.x * 0.05 + video.x;
    //color.y = video.y * 0.8;

    color.x = 0.0;
    color.y = 0.0;
    //color.z *= mix(1.0, video.z, smoothstep(30.0, 0.0, length(vWorldPos)) * 0.1);
    float saturation = color.y;
    color = hsv2rgb(color);
    video = hsv2rgb(video);


    video *= smoothstep(16.0, 5.0, vWorldPos.y);

    color = blendOverlay(color, video, 0.5);
    color = blendSoftLight(color, video, 0.5);
    color = blendAdd(color, baseColor, 0.1);

    color = pow(color*1.0, vec3(1.0));
    color *= smoothstep(13.0, 4.0, length(vWorldPos-vec3(-3.0, 15.0 - uScroll * 20.0, 0.0)));
    color *= smoothstep(25.0, 10.0, length(vWorldPos-vec3(-3.0, -2.0, 0.0)));
    color *= 1.25;




    gl_FragColor = vec4(color, 1.0);
}
