// ActiveTheory Shader: gradientSubtractShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uPressure, uVelocity;

vec2 boundary(vec2 uv) {
  return uv;
}

void main() {
  float L = texture2D(uPressure, boundary(vL)).x, R = texture2D(uPressure, boundary(vR)).x, T = texture2D(uPressure, boundary(vT)).x, B = texture2D(uPressure, boundary(vB)).x;
  vec2 velocity = texture2D(uVelocity, vUv).xy;
  velocity.xy -= vec2(R - L, T - B), gl_FragColor = vec4(velocity, 0, 1);
}
