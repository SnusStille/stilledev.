import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from "three";
import { room } from ".";

/**
 * A desk clock on the worktop, angled towards the camera so the time is
 * readable. It shows Gothenburg time.
 */

const WIDTH = 0.46;
const HEIGHT = 0.3;
const DEPTH = 0.07;
const TILT = -0.44;
const YAW = 0.14;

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

  ctx.fillStyle = "#060d11";
  ctx.fillRect(0, 0, w, h);

  // Backlit display glow.
  const glow = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w * 0.62);
  glow.addColorStop(0, "rgba(126, 214, 205, 0.22)");
  glow.addColorStop(1, "rgba(6, 13, 17, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Thin frame line inside the display.
  ctx.strokeStyle = "rgba(183, 239, 232, 0.16)";
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = "#e8fffb";
  ctx.font = "600 176px nbarchitekt, ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(timeFormat.format(new Date()), w / 2, h / 2 - 8);

  ctx.fillStyle = "rgba(183, 239, 232, 0.62)";
  ctx.font = "400 26px nbarchitekt, ui-monospace, monospace";
  ctx.fillText("GOTHENBURG", w / 2, h - 44);

  if (texture) texture.needsUpdate = true;
};

const build = () => {
  const group = new Group();
  group.name = "desk-clock";

  canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  draw();

  // Plinth, so the tilted display still looks like it stands on the desk.
  const foot = new Mesh(
    new BoxGeometry(WIDTH * 0.42, 0.022, DEPTH * 1.5),
    new MeshBasicMaterial({ color: "#101a1f" })
  );
  foot.position.y = 0.011;

  const body = new Group();
  body.position.y = 0.02;
  body.rotation.x = TILT;

  const shell = new Mesh(
    new BoxGeometry(WIDTH, HEIGHT, DEPTH),
    new MeshBasicMaterial({ color: "#16222a" })
  );
  shell.position.y = HEIGHT / 2;

  const face = new Mesh(
    new BoxGeometry(WIDTH * 0.93, HEIGHT * 0.86, 0.003),
    new MeshBasicMaterial({ map: texture })
  );
  face.position.set(0, HEIGHT / 2, DEPTH / 2 + 0.002);

  body.add(shell, face);
  group.add(foot, body);
  return group;
};

const init = () => {
  if (clock) return;

  clock = build();

  // On the worktop between the keyboard and the monitors, clear of the can.
  clock.position.set(-1.18, 1.5, 0.42);
  clock.rotation.y = YAW;

  room.group.add(clock);

  timer = window.setInterval(draw, 10000);
  document.fonts?.ready.then(() => draw()).catch(() => {});
};

const destroy = () => {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
};

export const deskClock = { init, destroy, update: draw, getMesh: () => clock };
