import gsap from "gsap";
import { Matrix4, Ray, Vector2, Vector3 } from "three";
import { camera } from "../core/camera";
import { threeSizes } from "./sizes";
import { playSound } from "../../features/sounds/utils/sounds";

import type { ClickableBox3 } from "../types";

type HoverListener = (box: ClickableBox3 | null) => void;

const HOVER_INTERVAL = 1 / 30;
const MATRIX_EPSILON = 0.000001;
const BOUNDS_EPSILON = 0.0001;

let hoveringBox: ClickableBox3 | null = null;
let active = true;
let initialized = false;
let pointerDirty = true;
let lastCheck = -Infinity;
const boxesToCheck: ClickableBox3[] = [];
const listeners = new Set<HoverListener>();
const pointer = new Vector2();
const ndcPointer = new Vector3();
const ray = new Ray();
const target = new Vector3();
const lastCameraMatrix = new Matrix4();
const lastBoxes: ClickableBox3[] = [];
const lastBounds: number[] = [];
const isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;

const updatePointer = (clientX: number, clientY: number) => {
  const rect = threeSizes.canvas?.getBoundingClientRect();
  pointer.x = ((clientX - (rect?.left ?? 0)) / Math.max(1, rect?.width ?? threeSizes.width)) * 2 - 1;
  pointer.y = -((clientY - (rect?.top ?? 0)) / Math.max(1, rect?.height ?? threeSizes.height)) * 2 + 1;
  pointerDirty = true;
};

const nearlyEqual = (a: number | undefined, b: number | undefined, epsilon: number) => {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= epsilon;
};

const hasWorldChanged = () => {
  const matrix = camera.instance.matrixWorld.elements;
  const previous = lastCameraMatrix.elements;
  for (let i = 0; i < 16; i++) {
    if (!nearlyEqual(matrix[i], previous[i], MATRIX_EPSILON)) return true;
  }
  if (boxesToCheck.length !== lastBoxes.length) return true;
  for (let i = 0; i < boxesToCheck.length; i++) {
    const box = boxesToCheck[i]!;
    if (box !== lastBoxes[i]) return true;
    const values = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
    const offset = i * 6;
    for (let j = 0; j < 6; j++) {
      if (!nearlyEqual(values[j], lastBounds[offset + j], BOUNDS_EPSILON)) return true;
    }
  }
  return false;
};

const rememberWorld = () => {
  lastCameraMatrix.copy(camera.instance.matrixWorld);
  lastBoxes.length = boxesToCheck.length;
  lastBounds.length = boxesToCheck.length * 6;
  for (let i = 0; i < boxesToCheck.length; i++) {
    const box = boxesToCheck[i]!;
    lastBoxes[i] = box;
    const offset = i * 6;
    lastBounds[offset] = box.min.x;
    lastBounds[offset + 1] = box.min.y;
    lastBounds[offset + 2] = box.min.z;
    lastBounds[offset + 3] = box.max.x;
    lastBounds[offset + 4] = box.max.y;
    lastBounds[offset + 5] = box.max.z;
  }
};

const publishHover = (next: ClickableBox3 | null, withSound = true) => {
  if (next === hoveringBox) return;
  hoveringBox = next;
  if (withSound && next?.hoverSound && !isTouchDevice) {
    playSound(next.hoverSound as any);
  }
  listeners.forEach(listener => listener(next));
};

const performRaycast = (withSound = true) => {
  let closestBox: ClickableBox3 | null = null;
  if (active && boxesToCheck.length) {
    camera.instance.updateWorldMatrix(true, false);
    camera.instance.getWorldPosition(ray.origin);
    ndcPointer.set(pointer.x, pointer.y, 0.5).unproject(camera.instance);
    ray.direction.copy(ndcPointer).sub(ray.origin).normalize();

    let closestDistance = Infinity;
    for (const box of boxesToCheck) {
      if (!ray.intersectBox(box, target)) continue;
      const distance = ray.origin.distanceTo(target);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestBox = box;
      }
    }
  }
  publishHover(closestBox, withSound);
  rememberWorld();
  pointerDirty = false;
};

const handleClick = (event: MouseEvent) => {
  if (!active || (event.target instanceof Element && event.target.closest("a, button, input, select, textarea, [role=button]"))) return;
  const rect = threeSizes.canvas?.getBoundingClientRect();
  if (!rect || event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
  updatePointer(event.clientX, event.clientY);
  performRaycast(false);
  hoveringBox?.onClick?.();
};

const handleMouseMove = (event: MouseEvent) => {
  updatePointer(event.clientX, event.clientY);
};
const handleResize = () => { pointerDirty = true; };
const handleVisibility = () => {
  if (!document.hidden) pointerDirty = true;
};

const tick = (time: number) => {
  if (!active || document.hidden || time - lastCheck < HOVER_INTERVAL) return;
  lastCheck = time;
  // The camera and clickable meshes can move while the pointer is still.
  // Compare their world state first; do not cast rays on idle frames.
  if (!pointerDirty && !hasWorldChanged()) return;
  performRaycast();
};

const init = () => {
  if (initialized) return;
  initialized = true;
  pointerDirty = true;
  lastCheck = -Infinity;
  if (!isTouchDevice) {
    gsap.ticker.add(tick);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
  }
  window.addEventListener("click", handleClick);
  document.addEventListener("visibilitychange", handleVisibility);
  threeSizes.on("resize", handleResize);
};

const destroy = () => {
  if (!initialized) return;
  initialized = false;
  if (!isTouchDevice) gsap.ticker.remove(tick);
  window.removeEventListener("mousemove", handleMouseMove);
  window.removeEventListener("click", handleClick);
  document.removeEventListener("visibilitychange", handleVisibility);
  threeSizes.off("resize", handleResize);
  publishHover(null, false);
  lastBoxes.length = 0;
  lastBounds.length = 0;
};

const setActive = (value: boolean) => {
  active = value;
  pointerDirty = true;
  if (!value) publishHover(null, false);
};

const subscribe = (listener: HoverListener) => {
  listeners.add(listener);
  listener(active ? hoveringBox : null);
  return () => { listeners.delete(listener); };
};

export const raycast = {
  init,
  destroy,
  setActive,
  subscribe,
  boxesToCheck,
  getHoveringBox: () => (active ? hoveringBox : null),
};
