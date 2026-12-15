attribute float messageIntensity;

varying vec2 vUv;
varying float vMessageIntensity;

void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);

    vUv = uv;
    vMessageIntensity = messageIntensity;
}
