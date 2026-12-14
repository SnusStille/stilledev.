import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  SRGBColorSpace,
  DoubleSide,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Bone } from "three";

/**
 * Apple Watch on the avatar's right wrist.
 *
 * The watch is rigidly parented to the forearm bone, so it follows the arm
 * through every animation while the face keeps pointing away from the wrist.
 * The display shows Gothenburg time and doubles as the scene's clock.
 */

const TIME_ZONE = "Europe/Stockholm";

let group: Group | null = null;
let texture: CanvasTexture | null = null;
let canvas: HTMLCanvasElement | null = null;
let timer = 0;
let currentMinute = "";

const readClock = () => {
  const now = new Date();
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(now);
  const date = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(now);
  return { time, date };
};

const paint = () => {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { time, date } = readClock();
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w, h);

  // Faint always-on glow behind the numerals.
  const glow = ctx.createRadialGradient(w / 2, h * 0.46, 8, w / 2, h * 0.46, w * 0.72);
  glow.addColorStop(0, "rgba(92, 124, 144, 0.32)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f4f8fa";
  ctx.font = `600 ${Math.round(w * 0.4)}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillText(time, w / 2, h * 0.44);

  ctx.strokeStyle = "rgba(150, 214, 182, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.58);
  ctx.lineTo(w * 0.66, h * 0.58);
  ctx.stroke();

  ctx.fillStyle = "#8fa6b2";
  ctx.font = `500 ${Math.round(w * 0.11)}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.fillText(date.toUpperCase(), w / 2, h * 0.71);

  if (texture) texture.needsUpdate = true;
  currentMinute = time;
};

const refresh = () => {
  if (!group || document.hidden) return;
  if (readClock().time !== currentMinute) paint();
};
const handleVisibility = () => { if (!document.hidden) refresh(); };

const build = () => {
  const watch = new Group();
  watch.name = "apple-watch";

  // Rubber band around the wrist, axis along the forearm (local Y).
  const band = new Mesh(
    new CylinderGeometry(0.082, 0.082, 0.048, 28, 1, true),
    new MeshBasicMaterial({ color: new Color(0x171b1e), side: DoubleSide })
  );
  band.position.set(0, 0, -0.104);
  watch.add(band);

  // Aluminium case resting on the back of the wrist.
  const caseMesh = new Mesh(
    new RoundedBoxGeometry(0.056, 0.064, 0.016, 3, 0.009),
    new MeshBasicMaterial({ color: new Color(0x8d979c) })
  );
  caseMesh.position.set(0, 0, -0.03);
  watch.add(caseMesh);

  // Dark glass inlay.
  const glass = new Mesh(
    new RoundedBoxGeometry(0.049, 0.057, 0.004, 3, 0.006),
    new MeshBasicMaterial({ color: new Color(0x05080a) })
  );
  glass.position.set(0, 0, -0.0205);
  watch.add(glass);

  // Display.
  canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 300;
  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;

  const face = new Mesh(
    new PlaneGeometry(0.043, 0.051),
    new MeshBasicMaterial({ map: texture })
  );
  face.position.set(0, 0, -0.018);
  watch.add(face);
  paint();

  // Digital crown.
  const crown = new Mesh(
    new CylinderGeometry(0.0045, 0.0045, 0.008, 12),
    new MeshBasicMaterial({ color: new Color(0xb7c0c4) })
  );
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.031, 0.006, -0.03);
  watch.add(crown);

  watch.visible = false;

  timer = window.setInterval(refresh, 15_000);
  document.addEventListener("visibilitychange", handleVisibility);
  document.fonts?.ready?.then(paint).catch(() => undefined);

  return watch;
};

const UP = new Vector3(0, 1, 0);

/**
 * Rigidly mount the watch on the wrist. `forearm` is the bone the watch is
 * parented to, `hand` the bone that marks the wrist itself.
 */
const attach = (forearm: Bone, hand: Bone) => {
  if (group?.parent) return;

  const watch = group ?? (group = build());

  const wrist = new Vector3().setFromMatrixPosition(hand.matrixWorld);
  const elbow = new Vector3().setFromMatrixPosition(forearm.matrixWorld);

  const along = new Vector3().subVectors(wrist, elbow);
  if (along.lengthSq() < 1e-8) return;
  along.normalize();

  // Sit just below the wrist joint rather than on top of it.
  const seat = wrist.clone().addScaledVector(along, -0.05);

  // Local frame: Y along the forearm, Z out of the back of the wrist.
  const yAxis = along.clone();
  const zAxis = UP.clone().addScaledVector(yAxis, -UP.dot(yAxis));
  if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
  zAxis.normalize();
  const xAxis = new Vector3().crossVectors(yAxis, zAxis).normalize();

  const worldRotation = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(xAxis, yAxis, zAxis)
  );
  const parentRotation = forearm.getWorldQuaternion(new Quaternion());

  watch.quaternion.copy(parentRotation.invert().multiply(worldRotation));
  watch.position.copy(forearm.worldToLocal(seat));
  watch.scale.setScalar(1);
  watch.visible = true;

  forearm.add(watch);
};

export const appleWatch = {
  attach,
  update: refresh,
  getGroup: () => group,
  destroy: () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", handleVisibility);
    timer = 0;
    if (group?.parent) group.parent.remove(group);
    group?.clear();
    group = null;
    texture?.dispose();
    texture = null;
    canvas = null;
    currentMinute = "";
  },
};
