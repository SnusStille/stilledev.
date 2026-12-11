import { CanvasTexture, SRGBColorSpace } from "three";

/**
 * Chest print for the knit: "I ♥ SWE".
 *
 * Painted on a transparent canvas and projected onto the torso in bind space by
 * the garment shader, so it follows the body through every animation.
 */

type Ctx = CanvasRenderingContext2D;

let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;

const heart = (ctx: Ctx, cx: number, cy: number, size: number) => {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.35, cy + s * 0.05, cx - s * 0.75, cy - s * 0.95, cx, cy - s * 0.3);
  ctx.bezierCurveTo(cx + s * 0.75, cy - s * 0.95, cx + s * 1.35, cy + s * 0.05, cx, cy + s * 0.85);
  ctx.closePath();
  ctx.fill();
};

const draw = () => {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const font = `600 ${Math.round(h * 0.46)}px nbarchitekt, "Helvetica Neue", Helvetica, Arial, sans-serif`;

  ctx.fillStyle = "#232d33";
  ctx.font = font;

  // "I"
  ctx.textAlign = "right";
  ctx.fillText("I", w * 0.33, h * 0.49);

  // heart
  ctx.fillStyle = "#a6343c";
  heart(ctx, w * 0.43, h * 0.47, h * 0.35);

  // "SWE"
  ctx.fillStyle = "#232d33";
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.fillText("SWE", w * 0.51, h * 0.49, w * 0.36);

  if (texture) texture.needsUpdate = true;
};

const init = () => {
  if (texture) return texture;

  canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 288;

  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  draw();

  document.fonts?.ready?.then(draw).catch(() => undefined);

  return texture;
};

export const shirtPrint = {
  init,
  getTexture: () => (texture ? texture : init()),
  destroy: () => {
    texture?.dispose();
    texture = null;
    canvas = null;
  },
};
