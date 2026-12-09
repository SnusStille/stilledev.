// ActiveTheory Shader: splatShader.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying vec2 vUv;
uniform sampler2D uTarget;
uniform vec3 color, bgColor;
uniform vec2 point, prevPoint;
uniform float aspectRatio, radius, canRender, uAdd;

float blendScreen(float base, float blend) {
  return 1.0 - (1.0 - base) * (1.0 - blend);
}

vec3 blendScreen(vec3 base, vec3 blend) {
  return vec3(blendScreen(base.r, blend.r), blendScreen(base.g, blend.g), blendScreen(base.b, blend.b));
}

float l(vec2 uv, vec2 point1, vec2 point2) {
  vec2 pa = uv - point1, ba = point2 - point1;
  pa.x *= aspectRatio, ba.x *= aspectRatio;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

float cubicOut(float t) {
  float f = t - 1.0;
  return f * f * f + 1.0;
}

void main() {
  vec3 splat = (1.0 - cubicOut(clamp(l(vUv, prevPoint.xy, point.xy) / radius, 0.0, 1.0))) * color, base = texture2D(uTarget, vUv).xyz;
  base *= canRender;
  vec3 outColor = mix(blendScreen(base, splat), base + splat, uAdd);
  gl_FragColor = vec4(outColor, 1);
}
