import { WebGLRenderTarget, Scene } from "three";
import { renderer } from "../renderer";
import { threeSizes } from "../../utils/sizes";
import { camera as mainCamera } from "../camera";

const instance = new WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  samples: 0,
  depthBuffer: false,
  stencilBuffer: false,
});

const scene = new Scene();
scene.add(mainCamera.parallaxGroup);

const init = () => {
  threeSizes.on("resize", resize);
  resize();
};

const render = () => {
  const rendererInstance = renderer.getInstance();
  rendererInstance.setRenderTarget(instance);
  rendererInstance.setClearColor("#092339");
  rendererInstance.render(scene, mainCamera.instance);
  rendererInstance.setRenderTarget(null);
};

const destroy = () => {
  threeSizes.off("resize", resize);
  instance.dispose();
};

const resize = () => {
  const { width, height, pixelRatio } = threeSizes;
  // The hologram is a secondary pass; it does not need full display resolution.
  instance.setSize(Math.max(1, Math.round(width * pixelRatio * 0.7)), Math.max(1, Math.round(height * pixelRatio * 0.7)));
};

export const renderTarget = { render, scene, init, instance, destroy };
