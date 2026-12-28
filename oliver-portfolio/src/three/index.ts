import { fallback } from "../composables/usePreloader";
import { camera } from "./core/camera";
import { renderer } from "./core/renderer";
import { objects } from "./objects";
import { renderTarget } from "./core/renderTarget";
import { threeSizes } from "./utils/sizes";
import { resources } from "../utils/resources";
import { raycast } from "./utils/raycast";

let canvas: HTMLCanvasElement | null = null;
let initialized = false;

const start = () => {
  resources.off("ready", start);
  if (!canvas || initialized) return;
  initialized = true;
  try {
    threeSizes.init(canvas);
    camera.init();
    renderTarget.init();
    renderer.init(canvas);
    objects.init();
    raycast.init();
  } catch (error) {
    console.error("Labs initialisation failed", error);
    fallback();
  }
};

const init = (_canvas: HTMLCanvasElement) => {
  if (canvas) return;
  canvas = _canvas;
  // Loading can finish before Vue mounts (or after the component unmounts).
  if (resources.isReady) start();
  else resources.on("ready", start);
};

const destroy = () => {
  resources.off("ready", start);
  canvas = null;
  if (!initialized) return;
  initialized = false;
  threeSizes.destroy();
  renderTarget.destroy();
  renderer.destroy();
  objects.destroy();
  raycast.destroy();
  camera.destroy();
};

export const three = { init, destroy };
