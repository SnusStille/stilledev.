// ActiveTheory Shader: curlShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uVelocity;

void main() {
  float L = texture2D(uVelocity, vL).y, R = texture2D(uVelocity, vR).y, T = texture2D(uVelocity, vT).x, B = texture2D(uVelocity, vB).x, vorticity = R - L - T + B;
  gl_FragColor = vec4(0.5 * vorticity, 0, 0, 1);
}
