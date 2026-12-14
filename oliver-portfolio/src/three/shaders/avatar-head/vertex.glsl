#include <skinning_pars_vertex>
#include ../includes/avatar-progress/vertex.glsl;

attribute float _hairlock;

varying vec2 vUv;
varying vec3 vLocal;
varying float vHairLock;

void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    // Lift the long side of the part in bind space. The head bones carry
    // the swept silhouette through the desk, standing and contact poses.
    float crown = smoothstep(5.86, 6.29, position.y);
    float part = exp(-pow(abs(position.x - 0.88) * 13.0, 2.0));
    transformed.x -= 0.085 * crown;
    transformed.y += crown * (0.08 - 0.075 * part);
    transformed.z -= crown * 0.07;
    // Longer, side-swept forelock, with a shorter graduated silhouette at the nape.
    float sweep = smoothstep(.14,.9,_hairlock)*smoothstep(.08,.64,1.-position.z);
    transformed.z -= .085*sweep;
    transformed.x -= .055*sweep;
    transformed.y += .035*crown - .072*sweep*(1.0-smoothstep(5.8,6.17,position.y));
    #include <skinning_vertex>

    #include <project_vertex>

    vModelProgress = getModelProgress(transformed);
    vUv = uv;
    vHairLock = _hairlock;
    // The exported head is Y-up and faces -Z in its bind pose.
    vLocal = position;
}
