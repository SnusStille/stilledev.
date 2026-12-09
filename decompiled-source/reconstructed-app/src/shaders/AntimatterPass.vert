// ActiveTheory Shader: AntimatterPass.vs
// Extracted & Formatted for DDW-X Architectural Reconstruction

varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
}
