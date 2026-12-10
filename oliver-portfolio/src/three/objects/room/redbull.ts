import {
  CanvasTexture,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import gsap from "gsap";
import { room } from ".";
import { camera } from "../../core/camera";
import { threeSizes } from "../../utils/sizes";

/**
 * A Red Bull can on the desk. Click it for the obvious joke; it answers
 * nothing else, never touches the avatar rig, and costs four tiny meshes.
 */

const HEIGHT = 0.44;
const RADIUS = 0.102;

const LINES = ["Red Bull gives you wings.", "…and heart attacks."] as const;

let can: Group | null = null;
let hitArea: Mesh | null = null;
let label: HTMLDivElement | null = null;
let sequence: gsap.core.Timeline | null = null;
let swallowNextClick = false;
let styleInjected = false;

const profile = () => {
  const h = HEIGHT / 2;
  const r = RADIUS;
  const points: Vector2[] = [];
  const push = (x: number, y: number) => points.push(new Vector2(x, y));
  push(0.001, -h);
  push(r * 0.62, -h);
  push(r * 0.9, -h + 0.008);
  push(r, -h + 0.03);
  push(r, h - 0.075);
  push(r * 0.97, h - 0.045);
  push(r * 0.9, h - 0.02);
  push(r * 0.82, h - 0.006);
  push(r * 0.8, h);
  push(0.001, h);
  return points;
};

const createTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Brushed aluminium, shaded across the circumference.
  const silver = ctx.createLinearGradient(0, 0, 512, 0);
  silver.addColorStop(0, "#5d6773");
  silver.addColorStop(0.1, "#a9b4bf");
  silver.addColorStop(0.24, "#eef3f7");
  silver.addColorStop(0.36, "#c4cdd6");
  silver.addColorStop(0.52, "#8b96a1");
  silver.addColorStop(0.68, "#c9d2da");
  silver.addColorStop(0.84, "#e2e9ef");
  silver.addColorStop(0.93, "#98a3ae");
  silver.addColorStop(1, "#5d6773");
  ctx.fillStyle = silver;
  ctx.fillRect(0, 0, 512, 512);

  // Blue field, red rule and the small silver band under it.
  const blue = ctx.createLinearGradient(0, 0, 512, 0);
  blue.addColorStop(0, "#0b2a53");
  blue.addColorStop(0.24, "#1b4b8d");
  blue.addColorStop(0.5, "#123a70");
  blue.addColorStop(0.76, "#1b4b8d");
  blue.addColorStop(1, "#0b2a53");
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 512, 150);

  const red = ctx.createLinearGradient(0, 0, 512, 0);
  red.addColorStop(0, "#7d1019");
  red.addColorStop(0.3, "#d02330");
  red.addColorStop(0.7, "#b81c28");
  red.addColorStop(1, "#7d1019");
  ctx.fillStyle = red;
  ctx.fillRect(0, 150, 512, 34);

  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.fillRect(0, 184, 512, 6);

  // Two quiet wordmark bars in the silver field.
  ctx.fillStyle = "rgba(18,58,112,.42)";
  ctx.fillRect(132, 300, 248, 18);
  ctx.fillStyle = "rgba(200,32,44,.55)";
  ctx.fillRect(196, 330, 120, 10);

  // Vertical sheen, so the metal reads as metal without a light.
  const sheen = ctx.createLinearGradient(0, 0, 512, 0);
  sheen.addColorStop(0, "rgba(0,0,0,.34)");
  sheen.addColorStop(0.2, "rgba(255,255,255,.14)");
  sheen.addColorStop(0.34, "rgba(255,255,255,.3)");
  sheen.addColorStop(0.5, "rgba(0,0,0,.12)");
  sheen.addColorStop(0.72, "rgba(255,255,255,.22)");
  sheen.addColorStop(0.9, "rgba(0,0,0,.2)");
  sheen.addColorStop(1, "rgba(0,0,0,.34)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const build = () => {
  const group = new Group();
  group.name = "redbull-can";

  const body = new Mesh(
    new LatheGeometry(profile(), 36),
    new MeshBasicMaterial({ map: createTexture() })
  );
  body.name = "redbull-body";

  // Invisible, slightly larger target so the can is easy to hit.
  hitArea = new Mesh(
    new LatheGeometry([new Vector2(0.001, -HEIGHT / 2), new Vector2(0.19, -HEIGHT / 2), new Vector2(0.19, HEIGHT / 2), new Vector2(0.001, HEIGHT / 2)], 12),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );

  group.add(body, hitArea);
  return group;
};

const injectStyle = () => {
  if (styleInjected) return;
  styleInjected = true;
  const style = document.createElement("style");
  style.textContent = `
    .redbull-line {
        position: fixed;
        left: 50%;
        bottom: max(64px, calc(env(safe-area-inset-bottom) + 54px));
        z-index: 999998;
        transform: translate(-50%, 8px);
        padding: .7rem 1.15rem;
        border: 1px solid rgb(155 206 209 / 26%);
        border-radius: 12px;
        background: rgb(8 16 20 / 88%);
        color: #eef4f4;
        font: 400 13px/1.4 nbarchitekt, monospace;
        letter-spacing: .02em;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity .3s ease, transform .3s cubic-bezier(.16,.84,.24,1);
    }
    .redbull-line[data-visible="true"] { opacity: 1; transform: translate(-50%, 0); }
    @media (max-width: 520px) {
        .redbull-line { font-size: 12px; white-space: normal; text-align: center; max-width: 84vw; }
    }
  `;
  document.head.appendChild(style);
};

const ensureLabel = () => {
  if (label) return label;
  injectStyle();
  label = document.createElement("div");
  label.className = "redbull-line";
  label.setAttribute("role", "status");
  label.setAttribute("aria-live", "polite");
  document.body.appendChild(label);
  return label;
};

const say = (text: string, hold: number) =>
  new Promise<void>((resolve) => {
    const node = ensureLabel();
    node.textContent = text;
    node.dataset.visible = "true";
    window.setTimeout(() => {
      node.dataset.visible = "false";
      window.setTimeout(resolve, 320);
    }, hold);
  });

const react = () => {
  if (!can) return;
  sequence?.kill();

  gsap.killTweensOf(can.rotation);
  sequence = gsap.timeline();
  sequence.to(can.rotation, { z: 0.22, duration: 0.16, ease: "power2.out" });
  sequence.to(can.rotation, { z: -0.12, duration: 0.18, ease: "power1.inOut" });
  sequence.to(can.rotation, { z: 0, duration: 0.22, ease: "power2.out" });

  say(LINES[0], 2000).then(() => {
    if (!sequence) return;
    say(LINES[1], 2400);
  });
};

const handlePointer = (event: PointerEvent) => {
  if (!can || !hitArea) return;
  const rect = threeSizes.canvas?.getBoundingClientRect();
  if (!rect || !rect.width || !rect.height) return;

  const pointer = new Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );

  const raycaster = new Raycaster();
  raycaster.setFromCamera(pointer, camera.instance);
  const hit = raycaster.intersectObject(hitArea, false).length > 0;
  if (!hit) return;

  event.preventDefault();
  event.stopPropagation();
  swallowNextClick = true;
  react();
};

/** The scene navigates on click, so a can click must not double as a scene click. */
const handleClick = (event: MouseEvent) => {
  if (!swallowNextClick) return;
  swallowNextClick = false;
  event.preventDefault();
  event.stopPropagation();
};

const init = () => {
  if (can) return;

  can = build();

  // The mouse always rests on the desk, so anchor the can to it instead of
  // guessing where the desktop ends.
  const mouse = room.group.getObjectByName("mouse");
  const anchor = mouse ? mouse.position : new Vector3(-0.8, 1.5, -0.54);
  can.position.set(anchor.x + 0.07, anchor.y + HEIGHT / 2, anchor.z - 0.34);

  room.group.add(can);

  window.addEventListener("pointerup", handlePointer, true);
  window.addEventListener("click", handleClick, true);
};

const destroy = () => {
  sequence?.kill();
  window.removeEventListener("pointerup", handlePointer, true);
  window.removeEventListener("click", handleClick, true);
  label?.remove();
  label = null;
};

export const redbull = { init, destroy, getCan: () => can };
