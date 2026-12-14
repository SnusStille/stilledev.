varying vec2 vUv;
uniform sampler2D uTexture;
uniform vec3 uVignetteColor;
uniform float uEntrance;
uniform float uAspectRatio;

void main() {
    vec3 plate = texture2D(uTexture, vUv).rgb;
    float vignette = smoothstep(0.3, 0.8, distance(vUv, vec2(0.5)) * 0.8);
    plate = mix(plate, uVignetteColor, vignette);

    // The projected scanner travels up from the floor. Use scroll position
    // alone so the optical seam tracks the dolly in both directions.
    float x = (vUv.x - 0.5) * min(uAspectRatio, 1.55);
    float edge = 1.50 * uEntrance - 0.16 - vUv.y - 0.36 * x * x;
    float alpha = smoothstep(-0.102, 0.085, edge);
    float rim = exp(-abs(edge) * 270.0) + 0.21 * exp(-abs(edge) * 27.0);
    gl_FragColor = vec4(plate + vec3(0.36, 0.90, 0.95) * rim, alpha);
}
