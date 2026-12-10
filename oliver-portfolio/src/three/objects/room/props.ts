import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { room } from ".";

/**
 * Desk dressing: keyboard, mug and a stack of books. Everything is unlit
 * (the room has no lights), so these are flat colours with painted shading.
 */

const DESK_Y = 1.5;

let container: Group | null = null;

const keyboardTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#cdc6b8";
  ctx.fillRect(0, 0, 512, 192);

  const cols = 15;
  const rows = 5;
  const pad = 6;
  const kw = (512 - pad * (cols + 1)) / cols;
  const kh = (192 - pad * (rows + 1)) / rows;

  ctx.fillStyle = "#1b2026";
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const wide = r === rows - 1 && c === 4;
      const x = pad + c * (kw + pad);
      const y = pad + r * (kh + pad);
      ctx.beginPath();
      ctx.roundRect(x, y, wide ? kw * 2.4 : kw, kh, 3);
      ctx.fill();
      if (wide) c += 1;
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const buildKeyboard = () => {
  const group = new Group();
  group.name = "keyboard";

  const body = new Mesh(new BoxGeometry(0.19, 0.012, 0.5), new MeshBasicMaterial({ color: "#d5cec1" }));
  body.position.y = 0.006;

  const keys = new Mesh(new PlaneGeometry(0.18, 0.48), new MeshBasicMaterial({ map: keyboardTexture() }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.y = 0.0125;

  group.add(body, keys);
  return group;
};

const buildMug = () => {
  const group = new Group();
  group.name = "mug";

  const body = new Mesh(
    new CylinderGeometry(0.055, 0.048, 0.11, 28, 1, true),
    new MeshBasicMaterial({ color: "#e8e2d5", side: 2 })
  );
  body.position.y = 0.055;

  const inside = new Mesh(
    new CylinderGeometry(0.053, 0.053, 0.004, 28),
    new MeshBasicMaterial({ color: "#2a1a12" })
  );
  inside.position.y = 0.09;

  const handle = new Mesh(
    new TorusGeometry(0.032, 0.009, 10, 22),
    new MeshBasicMaterial({ color: "#e8e2d5" })
  );
  handle.position.set(0, 0.058, 0.055);
  handle.rotation.y = Math.PI / 2;

  group.add(body, inside, handle);
  return group;
};

const buildBooks = () => {
  const group = new Group();
  group.name = "books";

  const covers = ["#7a8f86", "#b8a48c", "#3c4a52"];
  let height = 0;

  covers.forEach((color, index) => {
    const thickness = 0.028 - index * 0.004;
    const book = new Mesh(
      new BoxGeometry(0.24 - index * 0.02, thickness, 0.17 - index * 0.012),
      new MeshBasicMaterial({ color })
    );
    book.position.set(index * 0.012, height + thickness / 2, index * -0.008);
    book.rotation.y = (index % 2 === 0 ? 1 : -1) * 0.06;
    height += thickness;
    group.add(book);
  });

  return group;
};

const buildPlant = () => {
  const group = new Group();
  group.name = "desk-plant";

  const pot = new Mesh(
    new CylinderGeometry(0.052, 0.04, 0.082, 22, 1, true),
    new MeshBasicMaterial({ color: "#936b52", side: 2 })
  );
  pot.position.y = 0.041;

  const soil = new Mesh(
    new CylinderGeometry(0.049, 0.049, 0.006, 22),
    new MeshBasicMaterial({ color: "#33261d" })
  );
  soil.position.y = 0.079;
  group.add(pot, soil);

  const leaves = [
    { x: 0, z: 0, y: 0.17, s: 1, tilt: 0, spin: 0, color: "#3f6b4a" },
    { x: 0.036, z: 0.012, y: 0.146, s: 0.82, tilt: 0.5, spin: 0.6, color: "#4a7a52" },
    { x: -0.034, z: -0.014, y: 0.142, s: 0.78, tilt: -0.55, spin: -0.9, color: "#37603f" },
    { x: 0.012, z: -0.036, y: 0.132, s: 0.7, tilt: -0.35, spin: 2.1, color: "#4f8156" },
    { x: -0.018, z: 0.038, y: 0.126, s: 0.66, tilt: 0.42, spin: 3.4, color: "#356041" },
  ];

  leaves.forEach((leaf) => {
    const blade = new Mesh(
      new SphereGeometry(0.042, 10, 8),
      new MeshBasicMaterial({ color: leaf.color })
    );
    blade.position.set(leaf.x, leaf.y, leaf.z);
    blade.rotation.set(leaf.tilt, leaf.spin, leaf.tilt * 0.6);
    blade.scale.set(0.5 * leaf.s, 1.25 * leaf.s, 0.62 * leaf.s);
    group.add(blade);
  });

  return group;
};

const init = () => {
  if (container) return;

  container = new Group();
  container.name = "desk-props";

  const keyboard = buildKeyboard();
  keyboard.position.set(-1.06, DESK_Y, -0.16);
  keyboard.rotation.y = 0.04;

  const mug = buildMug();
  mug.position.set(-0.62, DESK_Y, 0.72);
  mug.rotation.y = -0.4;

  const books = buildBooks();
  books.position.set(-0.34, DESK_Y, 1.2);

  const plant = buildPlant();
  plant.position.set(-1.74, DESK_Y, -0.56);
  plant.rotation.y = 0.6;

  container.add(keyboard, mug, books, plant);
  room.group.add(container);
};

const destroy = () => {
  container = null;
};

export const props = { init, destroy };
