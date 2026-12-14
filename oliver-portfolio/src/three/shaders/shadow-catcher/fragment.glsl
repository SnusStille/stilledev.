varying vec2 vUv;

uniform sampler2D uTexture;
uniform vec3 uColorBackground;
uniform vec3 uColorShadow;

void main() {
    vec4 shadow = texture2D(uTexture, vUv);

    float intensity = shadow.r;
    if (intensity >= .99) discard;

    vec3 color = vec3(.025,.027,.049);

    gl_FragColor = vec4(color, .60*(1. - smoothstep(.1, .99, intensity)));
}
