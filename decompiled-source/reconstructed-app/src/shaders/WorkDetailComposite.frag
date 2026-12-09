// ActiveTheory Shader: WorkDetailComposite.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tDiffuse;
uniform float uRGBStrength;

varying vec2 vUv;

#require(rgbshift.fs)

void main() {
    gl_FragColor = getRGB(tDiffuse, vUv, 0.3, 0.002 * uRGBStrength);
}
