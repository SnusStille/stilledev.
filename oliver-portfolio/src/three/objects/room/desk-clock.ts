import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3 } from "three";
import { room } from ".";

/**
 * A small desk clock showing Gothenburg time, sitting next to the can.
 * Swedish time, so a visitor can tell whether it is the middle of the night
 * for the person at the desk.
 */

const WIDTH = 0.3;
const HEIGHT = 0.17;
const DEPTH = 0.05;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Stockholm",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

let clock: Group | null = null;
let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;
let timer: number | null = null;

const draw = () => {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = "#0a1216";
  ctx.fillRect(0, 0, w, h);

  // A soft glow in the middle, like a backlit display.
  const glow = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.6);
  glow.addColorStop(0, "rgba(120, 205, 198, 0.16)");
  glow.addColorStop(1, "rgba(10, 18, 22, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#c8f2ec";
  ctx.font = "600 64px nbarchitekt, ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(timeFormat.format(new Date()), w / 2, h / 2 - 6);

  ctx.fillStyle = "rgba(183, 239, 232, 0.55)";
  ctx.font = "400 17px nbarchitekt, ui-monospace, monospace";
  ctx.fillText("GOTHENBURG", w / 2, h - 22);

  if (texture) texture.needsUpdate = true;
};

const update = () => draw();

const build = () => {
  const group = new Group();
  group.name = "desk-clock";

  canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  draw();

  const shell = new Mesh(
    new BoxGeometry(WIDTH, HEIGHT, DEPTH),
    new MeshBasicMaterial({ color: "#161f24" })
  );
  shell.position.y = HEIGHT / 2 + 0.015;

  const face = new Mesh(
    new BoxGeometry(WIDTH * 0.9, HEIGHT * 0.82, 0.002),
    new MeshBasicMaterial({ map: texture })
  );
  face.position.set(0, HEIGHT / 2 + 0.015, DEPTH / 2 + 0.001);

  const foot = new Mesh(
    new BoxGeometry(WIDTH * 0.34, 0.016, DEPTH * 1.4),
    new MeshBasicMaterial({ color: "#0f171b" })
  );
  foot.position.y = 0.008;

  group.add(shell, face, foot);
  return group;
};

const init = () => {
  if (clock) return;

  clock = build();

  const mouse = room.group.getObjectByName("mouse");
  const anchor = mouse ? mouse.position : new Vector3(-0.8, 1.5, -0.54);

  // Behind the can, standing on the same desktop, angled toward the camera.
  clock.position.set(anchor.x - 0.2, anchor.y, anchor.z - 0.24);
  clock.rotation.y = Math.PI / 2;
  clock.rotation.z = -0.1;

  room.group.add(clock);

  timer = window.setInterval(update, 15000);
  // The face is drawn with the studio font; redraw once it is really loaded.
  document.fonts?.ready.then(() => draw()).catch(() => {});
};

const destroy = () => {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
};

export const deskClock = { init, destroy, update, getMesh: () => clock };
