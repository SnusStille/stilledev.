uniform sampler2D uTexture;
uniform sampler2D uEditor;
uniform float uMessageIntensity;

varying vec2 vUv;

varying float vMessageIntensity;

void main() {
    // Monitor 0 (right) has U in [0,.5]. The imported atlas allocates
    // different heights to the two panels.
    vec2 panel = vec2(vUv.x + .5 - vMessageIntensity, vUv.y / mix(.329,.355,vMessageIntensity));
    vec4 color = texture2D(uEditor, panel);
    vec2 messageUv = vec2(vUv.x, vUv.y + 0.5);
    vec4 messageColor = texture2D(uTexture, messageUv);

    color = mix(color, messageColor, vMessageIntensity * messageColor.a * uMessageIntensity);

    gl_FragColor = vec4(color.rgb, 1.0);
}
