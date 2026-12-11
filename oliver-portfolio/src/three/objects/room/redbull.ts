import {
  CanvasTexture,
  Group,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import gsap from "gsap";
import { room } from ".";
import { resources } from "../../../utils/resources";
import { camera } from "../../core/camera";
import { threeSizes } from "../../utils/sizes";

/**
 * A Red Bull can on the desk. Click it for the obvious joke; it answers
 * nothing else, never touches the avatar rig, and costs four tiny meshes.
 */

const HEIGHT = 0.51;

const LINES = ["Red Bull gives you wings.", "Mine are still compiling."] as const;

let can: Group | null = null;
let hitArea: Mesh | null = null;
let label: HTMLDivElement | null = null;
let sequence: gsap.core.Timeline | null = null;
let swallowNextClick = false;
let styleInjected = false;

const drawBull = (ctx: CanvasRenderingContext2D, direction: number) => {
  ctx.save();
  ctx.scale(direction, 1);
  ctx.beginPath();
  ctx.moveTo(-92, -15);
  ctx.lineTo(-76, -30);
  ctx.lineTo(-40, -26);
  ctx.lineTo(-24, -16);
  ctx.lineTo(-9, -18);
  ctx.lineTo(1, -8);
  ctx.lineTo(-11, -9);
  ctx.lineTo(-9, 3);
  ctx.lineTo(-25, 10);
  ctx.lineTo(-19, 26);
  ctx.lineTo(-31, 26);
  ctx.lineTo(-43, 8);
  ctx.lineTo(-66, 7);
  ctx.lineTo(-74, 26);
  ctx.lineTo(-88, 26);
  ctx.lineTo(-82, 5);
  ctx.lineTo(-98, -5);
  ctx.lineTo(-105, -25);
  ctx.lineTo(-98, -22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const createTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const silver = ctx.createLinearGradient(0, 0, canvas.width, 0);
  [ "#9fa9ba", "#f0f3f6", "#d0dbe5", "#f1f3f5", "#9fa9ba" ].forEach((color, i) => {
    silver.addColorStop(i / 4, color);
  });
  ctx.fillStyle = silver;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const x of [0, 384, 768]) {
    ctx.fillStyle = "#183c79";
    ctx.beginPath();
    ctx.moveTo(x - 192, 34);
    ctx.lineTo(x - 93, 34);
    ctx.lineTo(x - 150, 193);
    ctx.lineTo(x - 192, 193);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 192, 321);
    ctx.lineTo(x + 138, 321);
    ctx.lineTo(x + 82, 498);
    ctx.lineTo(x + 192, 498);
    ctx.fill();

    ctx.save();
    ctx.translate(x, 185);
    ctx.fillStyle = "#f3ca49";
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c51733";
    drawBull(ctx, 1);
    drawBull(ctx, -1);
    ctx.restore();

    ctx.fillStyle = "#c41733";
    ctx.font = "900 86px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Red Bull", x, 323, 241);
    ctx.fillStyle = "#193663";
    ctx.font = "700 30px Arial, sans-serif";
    ctx.fillText("ENERGY DRINK", x, 367);
  }

  const sheen = ctx.createLinearGradient(0, 0, canvas.width, 0);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(.28, "rgba(255,255,255,.15)");
  sheen.addColorStop(.52, "rgba(255,255,255,0)");
  sheen.addColorStop(.73, "rgba(255,255,255,.14)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
};

const build = () => {
  const group = new Group();
  group.name = "redbull-can";
  const model: Group = resources.items["redbull-can"].scene.clone();
  const labelMaterial = new MeshBasicMaterial({ map: createTexture() });
  const metal = new MeshBasicMaterial({ color: "#b1bac8" });
  const recess = new MeshBasicMaterial({ color: "#34404c" });
  model.traverse(object => {
    if (!(object instanceof Mesh)) return;
    if (object.name === "can-body") object.material = labelMaterial;
    else if (object.name === "can-opening") object.material = recess;
    else object.material = metal;
  });
  hitArea = new Mesh(
    new CylinderGeometry(0.17, 0.17, HEIGHT, 12),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  group.add(model, hitArea);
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
  if (!can || !hitArea || !room.group.visible ||
      (event.target instanceof Element && event.target.closest("button, a, input, dialog"))) return;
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
  can.position.set(anchor.x + 0.15, anchor.y + HEIGHT / 2, anchor.z - 0.34);
  can.rotation.y = 1.94;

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
