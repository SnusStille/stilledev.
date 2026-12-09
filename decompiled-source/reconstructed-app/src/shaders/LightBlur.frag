// ActiveTheory Shader: LightBlur.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform vec2 uDir;

#require(gaussianblur.fs)

void main() {
    gl_FragColor = blur9(tDiffuse, vUv, resolution, uDir);
}
