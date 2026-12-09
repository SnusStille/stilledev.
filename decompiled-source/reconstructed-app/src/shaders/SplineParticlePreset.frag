// ActiveTheory Shader: SplineParticlePreset.fs
// Extracted & Formatted for DDW-X Architectural Reconstruction

void main() {
sRandom = random;
sOrigin = origin;

float travel = texture2D(tLife, vUv).z;
vec3 target = getSplinePos(travel);

if (uSetup > 0.5 || travel < 0.001) {
    pos = target;
}

pos += (target - pos) * 0.07 * HZ;
}
