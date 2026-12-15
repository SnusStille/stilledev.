#include <skinning_pars_vertex>
#include ../includes/avatar-progress/vertex.glsl;

varying float vRestHeight;
varying vec3 vRestPosition;
varying vec3 vRestNormal;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>

    #include <project_vertex>

    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    vViewPosition = mvPosition.xyz;
    vNormal = normalize(normalMatrix * objectNormal);
    vRestHeight = position.y;
    vRestPosition = position;
    vRestNormal = normal;

    vModelProgress = getModelProgress(transformed);
}
