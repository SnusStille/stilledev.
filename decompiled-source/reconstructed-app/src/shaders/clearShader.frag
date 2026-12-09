// ActiveTheory Shader: clearShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying vec2 vUv;
uniform sampler2D uTexture;
uniform float value;

void main() {
  gl_FragColor = value * texture2D(uTexture, vUv);
}
