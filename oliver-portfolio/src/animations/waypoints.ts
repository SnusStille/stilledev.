import gsap from "gsap";
import { sizes } from "../utils/sizes";
import { sceneWeights } from "./scenes";
import { points } from "./waypoints-data";
import { Vector3 } from "three";

import type { SceneKey } from "./types";

const position = new Vector3();
const focus = new Vector3();

// Rebuilt only when the set of visible scenes changes; the weights themselves
// are read on every tick, so rebuilding the three arrays each frame would
// allocate 180 throwaway arrays a second for a result that rarely moves.
let activeSignature = "";

const signature = () => {
  const active = Object.keys(sceneWeights).filter(key => sceneWeights[key as SceneKey] > 0 && key in resolvedPoints);
  return `${sizes.isLandscape}|${active.join(",")}`;
};

const init = () => {
  updateReferences();
  activeSignature = signature();
  gsap.ticker.add(tick);
};

function weightedAverage<T extends { x: number; y: number; z: number }>(points: T[], weights: number[]): T {
  let total = 0,
    x = 0,
    y = 0,
    z = 0;

  for (let i = 0; i < points.length; i++) {
    const w = weights[i] ?? 0;
    total += w;
    x += points[i]!.x * w;
    y += points[i]!.y * w;
    z += points[i]!.z * w;
  }

  if (total === 0) total = 1;

  return { x: x / total, y: y / total, z: z / total } as T;
}

// cache
let positions: { x: number; y: number; z: number }[] = [];
let focuses: { x: number; y: number; z: number }[] = [];
let weights: number[] = [];
let activeKeys: SceneKey[] = [];
let resolvedPoints: typeof points.landscape | typeof points.portrait = points.landscape;

// called when viewport or scene set changes
function updateReferences() {
  const isLandscape = sizes.isLandscape;
  resolvedPoints = isLandscape ? points.landscape : points.portrait;

  const active = Object.entries(sceneWeights).filter(([key, weight]) => weight > 0 && key in resolvedPoints) as [
    SceneKey,
    number,
  ][];

  activeKeys = active.map(([key]) => key);
  positions = active.map(([key]) => resolvedPoints[key as keyof typeof resolvedPoints]!.position);
  focuses = active.map(([key]) => resolvedPoints[key as keyof typeof resolvedPoints]!.focus);
  weights = active.map(([, w]) => w);
}

const tick = () => {
  const next = signature();
  if (next !== activeSignature) {
    activeSignature = next;
    updateReferences();
  }

  // The weights move on every frame of a transition; the geometry does not.
  for (let i = 0; i < activeKeys.length; i++) {
    const key = activeKeys[i]!;
    weights[i] = sceneWeights[key];
  }

  const finalPos = weightedAverage(positions, weights);
  const finalFocus = weightedAverage(focuses, weights);

  position.set(finalPos.x, finalPos.y, finalPos.z);
  focus.set(finalFocus.x, finalFocus.y, finalFocus.z);
};

const destroy = () => {
  gsap.ticker.remove(tick);
};

export const waypoints = { init, points, updateReferences, position, focus, destroy };
