// ActiveTheory Shader: UnrealBloomPass.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

#require(UnrealBloom.fs)

void main() {
    vec4 color = texture2D(tDiffuse, vUv);
    color.rgb += getUnrealBloom(vUv);
    gl_FragColor = color;
}
