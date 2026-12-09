// ActiveTheory Shader: pressureShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying highp vec2 vUv, vL, vR, vT, vB;
uniform sampler2D uPressure, uDivergence;

vec2 boundary(vec2 uv) {
  return uv;
}

void main() {
  float L = texture2D(uPressure, boundary(vL)).x, R = texture2D(uPressure, boundary(vR)).x, T = texture2D(uPressure, boundary(vT)).x, B = texture2D(uPressure, boundary(vB)).x, C = texture2D(uPressure, vUv).x, divergence = texture2D(uDivergence, vUv).x, pressure = (L + R + B + T - divergence) * 0.25;
  gl_FragColor = vec4(pressure, 0, 0, 1);
}
