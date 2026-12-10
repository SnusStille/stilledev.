import {
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  SRGBColorSpace,
} from "three";
import gsap from "gsap";
import { room } from ".";
import { avatar } from "../avatar";
import { sceneWeights } from "../../../animations/scenes";

/**
 * A Red Bull can on the desk, and every now and then a sip from it.
 *
 * The can lives in room space. In the hero scene the room group and the avatar
 * both sit at the origin, so room space and avatar bone space are the same
 * space: the numbers below describe both the arm pose and the can path.
 */

const HEIGHT = 0.42;
const RADIUS = 0.11;

// Can centre while drinking: just above the wrist, tipped toward the lips.
const CARRY = new Vector3(-0.13, 2.16, 0.035);
const MOUTH = new Vector3(0.1, 2.32, 0.05);
const UP = new Vector3(0, 1, 0);

const SIP = {
  lift: 0.95,
  hold: 0.8,
  lower: 1.05,
  firstDelay: 16,
  gapMin: 28,
  gapMax: 52,
};

let can: Group | null = null;
const restPosition = new Vector3();
const carryRotation = new Quaternion();
const restRotation = new Quaternion();
const progress = { value: 0 };

let timer: gsap.core.Tween | null = null;
let timeline: gsap.core.Timeline | null = null;

const createTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  // Brushed silver body.
  const silver = ctx.createLinearGradient(0, 0, 256, 0);
  silver.addColorStop(0, "#7f8b96");
  silver.addColorStop(0.16, "#cfd7de");
  silver.addColorStop(0.34, "#f4f7f9");
  silver.addColorStop(0.52, "#c6ced6");
  silver.addColorStop(0.74, "#98a3ad");
  silver.addColorStop(1, "#7f8b96");
  ctx.fillStyle = silver;
  ctx.fillRect(0, 0, 256, 256);

  // Blue field and the thin red rule.
  ctx.fillStyle = "#12386f";
  ctx.fillRect(0, 0, 256, 62);
  ctx.fillStyle = "#c8202c";
  ctx.fillRect(0, 62, 256, 12);
  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.fillRect(0, 76, 256, 3);

  // Two quiet marks so the can is not a blank tube up close.
  ctx.fillStyle = "rgba(18,56,111,.5)";
  ctx.fillRect(96, 150, 64, 10);
  ctx.fillStyle = "rgba(200,32,44,.7)";
  ctx.fillRect(112, 168, 32, 6);

  // Vertical sheen over everything.
  const sheen = ctx.createLinearGradient(0, 0, 256, 0);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.36, "rgba(255,255,255,.22)");
  sheen.addColorStop(0.5, "rgba(255,255,255,.34)");
  sheen.addColorStop(0.64, "rgba(255,255,255,.05)");
  sheen.addColorStop(1, "rgba(0,0,0,.16)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

const build = () => {
  const group = new Group();
  group.name = "redbull-can";

  const side = new Mesh(
    new CylinderGeometry(RADIUS * 0.97, RADIUS, HEIGHT, 28, 1, true),
    new MeshBasicMaterial({ map: createTexture() })
  );

  const lid = new Mesh(new CircleGeometry(RADIUS * 0.97, 28), new MeshBasicMaterial({ color: "#dfe6ec" }));
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = HEIGHT / 2;

  const underside = new Mesh(new CircleGeometry(RADIUS, 28), new MeshBasicMaterial({ color: "#9aa5af" }));
  underside.rotation.x = Math.PI / 2;
  underside.position.y = -HEIGHT / 2;

  const tab = new Mesh(
    new CylinderGeometry(0.02, 0.02, 0.006, 12),
    new MeshBasicMaterial({ color: "#b9c3cc" })
  );
  tab.position.set(0.014, HEIGHT / 2 + 0.004, 0.012);

  group.add(side, lid, underside, tab);
  return group;
};

const init = () => {
  if (can) return;

  can = build();

  // The mouse is guaranteed to rest on the desk, so anchor the can to it
  // instead of guessing the desktop height in room space.
  const mouse = room.group.getObjectByName("mouse");
  const anchor = mouse ? mouse.position : new Vector3(-0.8, 1.5, -0.54);
  restPosition.set(anchor.x + 0.07, anchor.y + HEIGHT / 2, anchor.z - 0.34);

  can.position.copy(restPosition);
  room.group.add(can);

  const direction = MOUTH.clone().sub(CARRY).normalize();
  carryRotation.setFromUnitVectors(UP, direction);

  schedule(SIP.firstDelay);
};

const applyArc = () => {
  if (!can) return;
  can.position.lerpVectors(restPosition, CARRY, progress.value);
  can.quaternion.slerpQuaternions(restRotation, carryRotation, progress.value);
};

const sip = () => {
  if (!can) return;

  if (document.hidden || sceneWeights.hero < 0.9) {
    schedule(SIP.gapMin);
    return;
  }

  timeline = gsap.timeline({
    onComplete: () => {
      timeline = null;
      schedule(SIP.gapMin + Math.random() * (SIP.gapMax - SIP.gapMin));
    },
  });

  const inOut = "power2.inOut";

  // Arm and can share one arc: he picks it up as the hand rises.
  timeline.to(progress, { value: 1, duration: SIP.lift, ease: inOut, onUpdate: applyArc }, 0);
  timeline.to(avatar.drink, { value: 1, duration: SIP.lift, ease: inOut }, 0.06);

  timeline.to({}, { duration: SIP.hold });

  timeline.to(progress, { value: 0, duration: SIP.lower, ease: inOut, onUpdate: applyArc });
  timeline.to(avatar.drink, { value: 0, duration: SIP.lower, ease: inOut }, "<0.06");

  return timeline;
};

const schedule = (delay: number) => {
  timer?.kill();
  timer = gsap.delayedCall(delay, () => {
    timer = null;
    sip();
  });
};

const destroy = () => {
  timer?.kill();
  timeline?.kill();
  timer = null;
  timeline = null;
  avatar.drink.value = 0;
  progress.value = 0;
};

export const redbull = { init, destroy, sip, getCan: () => can };
