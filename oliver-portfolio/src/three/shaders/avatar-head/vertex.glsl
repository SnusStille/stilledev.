#include <skinning_pars_vertex>
#include ../includes/avatar-progress/vertex.glsl;

attribute float _hairlock;

varying vec2 vUv;
varying vec3 vLocal;
varying float vHairLock;

void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>

    #include <project_vertex>

    vModelProgress = getModelProgress(transformed);
    vUv = uv;
    vHairLock = _hairlock;
    // The exported head is Y-up and faces -Z in its bind pose.
    vLocal = position;
}
