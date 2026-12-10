import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";
import { room } from ".";

/**
 * A real LED desk clock standing on the worktop, angled up towards the camera
 * so the time is legible. Seven-segment digits, Gothenburg time.
 */

const WIDTH = 0.36;
const HEIGHT = 0.2;
const DEPTH = 0.08;
const TILT = -0.42;
const YAW = 0.12;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Stockholm",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Stockholm",
  weekday: "short",
  day: "2-digit",
});

/** Seven-segment masks, order: a b c d e f g. */
const DIGITS: Record<string, number[]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "2": [1, 1, 0, 1, 1, 0, 1],
  "3": [1, 1, 1, 1, 0, 0, 1],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "5": [1, 0, 1, 1, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
  "9": [1, 1, 1, 1, 0, 1, 1],
};

let clock: Group | null = null;
let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;
let timer: number | null = null;

const segment = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};

const digit = (
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: string,
  unlit: string
) => {
  const mask = DIGITS[value] ?? DIGITS["0"] ?? [];
  const pad = w * 0.12;
  const thickness = w * 0.17;
  const midY = y + h / 2;

  ctx.lineCap = "round";
  ctx.lineWidth = thickness;

  const parts: Array<[number, number, number, number]> = [
    [x + pad, y, x + w - pad, y], // a
    [x + w, y + pad, x + w, midY - pad], // b
    [x + w, midY + pad, x + w, y + h - pad], // c
    [x + pad, y + h, x + w - pad, y + h], // d
    [x, midY + pad, x, y + h - pad], // e
    [x, y + pad, x, midY - pad], // f
    [x + pad, midY, x + w - pad, midY], // g
  ];

  parts.forEach((part, index) => {
    const on = mask[index] === 1;
    ctx.strokeStyle = on ? lit : unlit;
    ctx.shadowColor = on ? lit : "transparent";
    ctx.shadowBlur = on ? thickness * 1.6 : 0;
    segment(ctx, part[0], part[1], part[2], part[3]);
  });

  ctx.shadowBlur = 0;
};

const draw = () => {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = "#04090c";
  ctx.fillRect(0, 0, w, h);

  // Glass sheen over the panel, plus a soft backlight bloom.
  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, "rgba(120, 190, 190, 0.16)");
  sheen.addColorStop(0.45, "rgba(40, 80, 86, 0.05)");
  sheen.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const parts = timeFormat.format(new Date()).split(":");
  const hours = parts[0] ?? "00";
  const minutes = parts[1] ?? "00";

  const lit = "#9dffdd";
  const unlit = "rgba(120, 190, 180, 0.07)";
  const digitW = 98;
  const digitH = 150;
  const top = 48;
  const gap = 10;

  digit(ctx, hours.charAt(0), 34, top, digitW, digitH, lit, unlit);
  digit(ctx, hours.charAt(1), 34 + digitW + gap, top, digitW, digitH, lit, unlit);

  // Colon.
  ctx.fillStyle = "#d9ffef";
  ctx.shadowColor = lit;
  ctx.shadowBlur = 14;
  [0.36, 0.64].forEach((pos) => {
    ctx.beginPath();
    ctx.arc(w / 2, top + digitH * pos, 11, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.shadowBlur = 0;

  const secondPair = w - 34 - digitW * 2 - gap;
  digit(ctx, minutes.charAt(0), secondPair, top, digitW, digitH, lit, unlit);
  digit(ctx, minutes.charAt(1), secondPair + digitW + gap, top, digitW, digitH, lit, unlit);

  ctx.fillStyle = "rgba(157, 255, 221, 0.55)";
  ctx.font = "500 20px nbarchitekt, ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(dateFormat.format(new Date()).toUpperCase(), w / 2, h - 30);

  if (texture) texture.needsUpdate = true;
};

const build = () => {
  const group = new Group();
  group.name = "desk-clock";

  canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  draw();

  // Low foot so the tilted case still reads as standing on the desk.
  const foot = new Mesh(
    new BoxGeometry(WIDTH * 0.66, 0.018, DEPTH * 1.35),
    new MeshBasicMaterial({ color: "#0a1216" })
  );
  foot.position.y = 0.009;

  const body = new Group();
  body.position.y = 0.017;
  body.rotation.x = TILT;

  const shell = new Mesh(
    new BoxGeometry(WIDTH, HEIGHT, DEPTH),
    new MeshBasicMaterial({ color: "#121c21" })
  );
  shell.position.y = HEIGHT / 2;

  // Recessed black glass panel that holds the digits.
  const panel = new Mesh(
    new BoxGeometry(WIDTH * 0.9, HEIGHT * 0.8, 0.004),
    new MeshBasicMaterial({ color: "#04090c" })
  );
  panel.position.set(0, HEIGHT / 2, DEPTH / 2 + 0.001);

  const face = new Mesh(
    new BoxGeometry(WIDTH * 0.84, HEIGHT * 0.72, 0.003),
    new MeshBasicMaterial({ map: texture })
  );
  face.position.set(0, HEIGHT / 2, DEPTH / 2 + 0.003);

  // Snooze bar on top.
  const button = new Mesh(
    new BoxGeometry(WIDTH * 0.22, 0.012, DEPTH * 0.34),
    new MeshBasicMaterial({ color: "#1b2830" })
  );
  button.position.set(0, HEIGHT + 0.005, 0.004);

  body.add(shell, panel, face, button);
  group.add(foot, body);
  return group;
};

const init = () => {
  if (clock) return;

  clock = build();

  // Front of the worktop, between the keyboard and the mug, clear of the can.
  clock.position.set(-1.16, 1.5, 0.52);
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
