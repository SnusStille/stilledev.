// ActiveTheory Shader: TreeSceneComposite.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tDiffuse;
uniform float uRGBStrength;
uniform vec2 uContrast;

varying vec2 vUv;

#require(UnrealBloom.fs)
#require(rgbshift.fs)
#require(contrast.glsl)
#require(simplenoise.glsl)

void main() {
    vec3 color = getRGB(tDiffuse, vUv, 0.3, -0.0002).rgb;
    color = adjustContrast(color, uContrast.x, uContrast.y);
    // color += pow(getUnrealBloom(vUv), vec3(1.1)) * 0.4;

    gl_FragColor = vec4(color, 1.0);
}
