// ActiveTheory Shader: AntimatterCopy.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

uniform sampler2D tDiffuse;
varying vec2 vUv;

void main() {
  gl_FragColor = texture2D(tDiffuse, vUv);
}
