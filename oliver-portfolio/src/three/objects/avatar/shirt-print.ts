import { CanvasTexture, SRGBColorSpace } from "three";

// Separate front and back artwork in one atlas, bound to the moving mesh.
let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;
const draw = () => {
  const ctx=canvas?.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0,0,1024,576);
  ctx.textAlign="center";
  ctx.fillStyle="#07417b";
  ctx.font="900 300px Urbanist,Arial,sans-serif";
  ctx.fillText("10",256,466,312);
  // Embroidered national colours, drawn without federation or sponsor artwork.
  ctx.fillRect(335,112,110,69);
  ctx.fillStyle="#ffdb29";
  ctx.fillRect(369,112,14,69);
  ctx.fillRect(335,139,110,14);
  ctx.fillStyle="#073975";
  ctx.font="bold 97px Arial,sans-serif";
  ctx.fillText("STILLE",768,122,425);
  ctx.font="900 394px Urbanist,Arial,sans-serif";
  ctx.fillText("10",768,470,410);
  if (texture) texture.needsUpdate=true;
};

const init = () => {
  if (texture) return texture;

  canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 576;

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
