// ActiveTheory Shader: divergenceShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uVelocity;

void main() {
  float L = texture2D(uVelocity, vL).x, R = texture2D(uVelocity, vR).x, T = texture2D(uVelocity, vT).y, B = texture2D(uVelocity, vB).y;
  vec2 C = texture2D(uVelocity, vUv).xy;
  L = vL.x < 0.0 ? -C.x : L, R = vR.x > 1.0 ? -C.x : R, T = vT.y > 1.0 ? -C.y : T, B = vB.y < 0.0 ? -C.y : B;
  float div = 0.5 * (R - L + T - B);
  gl_FragColor = vec4(div, 0, 0, 1);
}
