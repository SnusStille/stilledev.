import { Mesh, ShaderMaterial, PlaneGeometry, Color } from "three";
import { scene } from "../../core/scene";
import vertexShader from "../../shaders/dark-plane/vertex.glsl";
import fragmentShader from "../../shaders/dark-plane/fragment.glsl";
import gsap from "gsap";
import { sceneWeightsInOut } from "../../../animations/scenes";
import { renderTarget } from "../../core/renderTarget";
import { sizes } from "../../../utils/sizes";

let mesh: Mesh<PlaneGeometry, ShaderMaterial> | null = null;
const entrance = { value: 0 };
const aspect = { value: 1 };

const tick = () => {
  if (!mesh) return;
  const progress = sceneWeightsInOut.about;
  mesh.visible = progress.in > 0.001 && progress.out < 0.999;
  entrance.value = progress.in;
  aspect.value = sizes.width / sizes.height;
};

const init = () => {
  if (mesh) return;
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTexture: { value: renderTarget.instance.texture },
      uVignetteColor: { value: new Color("rgb(0, 15, 61)") },
      uEntrance: entrance,
      uAspectRatio: aspect,
    },
  });
  mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  scene.instance.add(mesh);
  tick();
  gsap.ticker.add(tick);
};

const destroy = () => {
  gsap.ticker.remove(tick);
  mesh?.removeFromParent();
  mesh?.geometry.dispose();
  mesh?.material.dispose();
  mesh = null;
};

export const darkPlane = { init, destroy };
