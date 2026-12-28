import EventEmitter from "../../utils/EventEmitter";

const smallGPU = navigator.hardwareConcurrency <= 4 || matchMedia("(pointer: coarse)").matches;
const maxCanvasPixels = smallGPU ? 1152 * 720 : 1600 * 900;

class ThreeSizes extends EventEmitter<{
  resize: { width: number; height: number; pixelRatio: number };
}> {
  width: number = 0;
  height: number = 0;
  pixelRatio: number = 1;
  canvas: HTMLCanvasElement | null = null;
  observer: ResizeObserver | null = null;

  init(_canvas: HTMLCanvasElement) {
    this.canvas = _canvas;
    this.observer = new ResizeObserver(this.resize.bind(this));
    this.observer.observe(this.canvas);
    this.resize();
  }

  resize() {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const { width, height } = rect;
    const pixelRatio = Math.min(window.devicePixelRatio, 2, Math.sqrt(maxCanvasPixels / (width * height)));
    if (this.width === width && this.height === height && this.pixelRatio === pixelRatio) return;
    this.width = width;
    this.height = height;
    this.pixelRatio = pixelRatio;
    this.emit("resize", { width: this.width, height: this.height, pixelRatio: this.pixelRatio });
  }

  destroy() {
    this.observer?.disconnect();
    this.observer = null;
    this.canvas = null;
  }
}

export const threeSizes = new ThreeSizes();
