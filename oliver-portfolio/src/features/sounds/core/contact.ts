import { playSound } from "../utils/sounds";
import { sprites } from "../definitions/sprites";
import { sceneWeights } from "../../../animations/scenes";
import { clamp } from "../../../utils/math";
import { projectVisible } from "../../../composables/useRouteObserver";
import gsap from "gsap";

const SNORE_INTERVAL = 2.0833332538604736 * 2;

let snoreTimeout: gsap.core.Tween | null = null;
let currentId: number | undefined;

const scheduleNextSnore = () => {
  snoreTimeout = gsap.delayedCall(SNORE_INTERVAL, () => {
    currentId = playSound("snore");
    scheduleNextSnore();
  });
};

export const tick = (enabled: boolean) => {
  const volume = enabled && !projectVisible.value ? clamp(sceneWeights.contact * 0.5, 0, 1) : 0;
  sprites.contact.howl.volume(volume);
  if (volume <= 0.01) {
    stopSnoreRepetition();
  } else if (!snoreTimeout) {
    currentId = playSound("snore");
    scheduleNextSnore();
  }
};

export const stopSnoreRepetition = () => {
  if (snoreTimeout) {
    snoreTimeout.kill();
    snoreTimeout = null;
  }
  if (currentId) {
    sprites.contact.howl.stop(currentId);
    currentId = undefined;
  }
};
