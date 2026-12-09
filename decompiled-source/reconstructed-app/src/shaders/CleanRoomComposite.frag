// ActiveTheory Shader: CleanRoomComposite.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tDiffuse;
uniform float uRGBStrength;
uniform float uVolumetricStrength;
uniform vec2 uContrast;
uniform sampler2D tVolumetricBlur;

varying vec2 vUv;

#require(UnrealBloom.fs)
#require(rgbshift.fs)
#require(contrast.glsl)
#require(simplenoise.glsl)

void main() {
    vec3 color = texture2D(tDiffuse, vUv).rgb;//getRGB(tDiffuse, vUv, 0.3, 0.002 * uRGBStrength).rgb;
    color = adjustContrast(color, uContrast.x, uContrast.y);
    // color += pow(getUnrealBloom(vUv), vec3(1.5)) * 0.4;
    //color += (-0.5 + getNoise(vUv, time)) * 0.1;
    color += texture2D(tVolumetricBlur, vUv).rgb * uVolumetricStrength;
    //color = texture2D(tVolumetricBlur, vUv).rgb;

    gl_FragColor = vec4(color, 1.0);
}
