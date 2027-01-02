import { ref } from "vue";
import { Vector4 } from "three";
import { sky, sunPosition } from "./climate";
import { clockTime, solarDay } from "./solarDay";
import { sceneWeights } from "../../animations/scenes";

// All room materials share this vector. A preview never changes the
// underlying Gothenburg forecast or the visitor's system time.
export const exposure = new Vector4();
export const sampleTime = ref("");
export const sampleInstant = ref<number | null>(null);
export const playing = ref(false);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let start: number | null = null;
let origin = 0, midnight = 0, duration = 0;
let lastStep = -1;

function sample(instant: number) {
  const [height, azimuth] = sunPosition(new Date(instant));
  exposure.set(height, azimuth, 0, 0);
  sampleTime.value = clockTime(instant);
  sampleInstant.value = instant;
}

export function previewTime(instant: number) {
  start = null;
  playing.value = false;
  sample(instant);
}

export function toggleDay() {
  if (start !== null || sampleInstant.value !== null) return endDay();
  if (reduced.matches) return previewTime(Date.now() + 43200000);
  playDay(Date.now());
}
export function playDay(from: number) {
  const day = solarDay(from);
  midnight = day.start;
  duration = day.end - day.start;
  origin = from - midnight;
  start = performance.now();
  playing.value = true;
  lastStep = -1;
  updateDay();
}
export function endDay() {
  start = null;
  playing.value = false;
  sampleTime.value = "";
  sampleInstant.value = null;
  exposure.copy(sky);
}
export function updateDay() {
  if (sceneWeights.hero < .5) {
    if (sampleInstant.value !== null) endDay();
    exposure.copy(sky);
    return;
  }
  if (start === null) {
    if (sampleInstant.value === null) exposure.copy(sky);
    return;
  }
  const elapsed = (performance.now() - start) / 1000;
  if (elapsed >= 12 || reduced.matches) return endDay();
  // Smooth light at frame rate, but limit canvas and Vue updates to 8 Hz.
  // Stay on the selected local day, including 23- and 25-hour Sundays.
  const instant = midnight + (origin + duration * elapsed / 12) % duration;
  const step = Math.floor(elapsed * 8);
  if (step !== lastStep) {
    sample(instant);
    lastStep = step;
  } else {
    const [height, azimuth] = sunPosition(new Date(instant));
    exposure.set(height, azimuth, 0, 0);
  }
}
