import { Box3, BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from "three";
import { room } from ".";
import { playing, sampleTime, toggleDay } from "../daylight";
import { sceneWeights } from "../../../animations/scenes";
import { raycast } from "../../utils/raycast";
import type { ClickableBox3 } from "../../types";
const hit: ClickableBox3 = new Box3();
hit.onClick=toggleDay;
hit.hoverSound="hover";

/**
 * A desk clock on the worktop, angled towards the camera so the time is
 * readable. It shows Gothenburg time.
 */

const WIDTH = 0.76;
const HEIGHT = 0.32;
const DEPTH = 0.07;
const TILT = -0.44;
const YAW = 1.94;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Stockholm",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

let clock: Group | null = null;
let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;
let timer: number | null = null;
let currentMinute = "";

const draw = (force = false) => {
  if (!canvas) return;
  const minute = sampleTime.value || timeFormat.format(new Date());
  if (!force && minute === currentMinute) return;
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
  ctx.font = "700 166px nbarchitekt, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(minute, w / 2, h / 2 - 16, w - 80);

  ctx.fillStyle = "rgba(183, 239, 232, 0.62)";
  ctx.font = "400 26px nbarchitekt, monospace";
  ctx.fillText(playing.value ? "TIME LAPSE" : sampleTime.value ? "PREVIEW" : "GOTHENBURG · SE", w / 2, h - 48);

  currentMinute = minute;
  if (texture) texture.needsUpdate = true;
};

const refresh = () => { if (!document.hidden) draw(); };
const handleVisibility = () => { if (!document.hidden) draw(); };

const build = () => {
  const group = new Group();
  group.name = "desk-clock";

  canvas = document.createElement("canvas");
  canvas.width = 768;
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

let lastSample="";
const tick = () => {
  if(!clock || sceneWeights.hero < .85) {hit.makeEmpty();return;}
  hit.setFromObject(clock).expandByScalar(.105);
  if(sampleTime.value !== lastSample){
    lastSample=sampleTime.value;
    draw(true);
  }
};

const init = () => {
  if(!raycast.boxesToCheck.includes(hit)) raycast.boxesToCheck.push(hit);
  if (!clock) {
    clock = build();

    // The front edge of the worktop is visible beside the avatar.
    clock.position.set(-0.38, 1.506, -1.68);
    clock.rotation.y = YAW;
    room.group.add(clock);
  }
  draw(true);
  if (timer === null) {
    timer = window.setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", handleVisibility);
  }
  document.fonts?.ready.then(() => draw(true)).catch(() => undefined);
};

const destroy = () => {
  const index=raycast.boxesToCheck.indexOf(hit);
  if(index>=0) raycast.boxesToCheck.splice(index,1);
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", handleVisibility);
};

export const deskClock = { init, tick, destroy, update: draw, getMesh: () => clock };
