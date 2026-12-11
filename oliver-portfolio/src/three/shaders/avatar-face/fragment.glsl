#include ../includes/avatar-progress/fragment.glsl;

varying vec2 vUv;
uniform sampler2D uTexture;
uniform float uFrame;

#define ROWS 4.
#define COLUMNS 4.

void main() {
  // Calculate tile position
  float column = mod(uFrame, COLUMNS);
  float row = floor(uFrame / COLUMNS);

  // Flip Y because texture atlases often start from top-left
  row = (ROWS - 1.0) - row;

  // Scale UVs to a single tile
  vec2 uv = vUv;
  uv.x = (uv.x + column) / COLUMNS;
  uv.y = (uv.y + row) / ROWS;

  vec4 textureColor = texture2D(uTexture, uv);

  float iris = smoothstep(0.12, 0.39, textureColor.b - textureColor.r);
  textureColor.rgb = mix(textureColor.rgb, vec3(0.15, 0.23, 0.29), iris * 0.78);

  // The relaxed pose keeps the slight smile from the portrait.
  if (uFrame < 4.0) {
    float x = vUv.x - 0.5;
    float curve = 0.365 + 3.8 * x * x;
    float smile = (1.0 - smoothstep(0.006, 0.012, abs(vUv.y - curve)))
        * (1.0 - smoothstep(0.052, 0.065, abs(x)));
    textureColor.rgb = mix(textureColor.rgb, vec3(0.29, 0.12, 0.095), smile);
    textureColor.a = max(textureColor.a, smile);
  }
  float progress = getProgress();

  gl_FragColor = vec4(textureColor.rgb, progress * textureColor.a);
}
