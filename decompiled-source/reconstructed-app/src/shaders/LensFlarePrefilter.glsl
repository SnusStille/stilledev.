// ActiveTheory Shader: LensFlarePrefilter.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

#!ATTRIBUTES

#!UNIFORMS
uniform sampler2D tMap;
uniform float uThreshold;
uniform float uRotate;

#!VARYINGS
varying vec2 vUv;

#!SHADER: LensFlarePrefilter.vs
void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
}


#!SHADER: LensFlarePrefilter.fs

#require(transformUV.glsl)
#require(luma.fs)

void main() {

    vec2 uv = vUv;

    uv = rotateUV(uv, -uRotate);

    vec4 c = texture2D(tMap, vec2(uv.x, uv.y));

    // threshold the brightness

    float brightness = luma(c.rgb);
    if (brightness < uThreshold) {
        c = vec4(0.);
    }

    gl_FragColor = vec4(c.rgb, 1.0);
}
