import gsap from "gsap";
import { animations as avatarAnimations } from "./animations";
import { desktops } from "../room/desktops";
import { sceneWeights } from "../../../animations/scenes";
import { messagePopup } from "../room/message-popup";
import { sizes } from "../../../utils/sizes";
import { playSound } from "../../../features/sounds/utils/sounds";
import { sprites } from "../../../features/sounds/definitions/sprites";

let loopCall: gsap.core.Tween | null = null;
let activeTimeline: gsap.core.Timeline | null = null;
let currentId: number | undefined;
let stopped = true;
const isActive = { value: false };

const INTERVAL_DURATION = 7;

const stopSound = () => {
  if (currentId !== undefined) {
    sprites.room.howl.stop(currentId);
    currentId = undefined;
  }
};

const handleWindowVisible = () => {
  if (isActive.value) stopSound();
};

const startInterval = () => {
  const { actions } = avatarAnimations;
  const leftDesktop = actions.get("left-desktop");
  const idle = actions.get("desktop-idle");
  if (!leftDesktop || !idle) return;
  const clip = leftDesktop.getClip();

  const calcDelay = () => Math.floor(INTERVAL_DURATION + Math.random() * 6 + clip.duration);

  const schedule = () => {
    if (stopped) return;
    loopCall = gsap.delayedCall(calcDelay(), playAnimation);
  };

  const playAnimation = () => {
    loopCall = null;
    if (stopped) return;
    // Store every recursively scheduled call so destroy() owns the whole chain.
    schedule();
    if (sceneWeights.hero < 0.95 || !sizes.visible) return;

    activeTimeline?.kill();
    const timeline = gsap.timeline({
      duration: clip.duration + 0.2,
      onComplete: () => {
        avatarAnimations.play("desktop-idle", 0.3);
        isActive.value = false;
        if (activeTimeline === timeline) activeTimeline = null;
      },
    });
    activeTimeline = timeline;
    isActive.value = true;

    timeline.add(() => {
      avatarAnimations.play("left-desktop", 0.3);
    }, 0.2);

    stopSound();
    timeline.add(() => {
      if (!stopped) currentId = playSound("keyboard");
    }, 1.6);

    desktops.showMessage();
    messagePopup.show();
  };

  stopped = false;
  schedule();
};

const init = () => {
  if (!stopped) return;
  startInterval();
  sizes.on("show", handleWindowVisible);
};

const destroy = () => {
  stopped = true;
  loopCall?.kill();
  activeTimeline?.kill();
  loopCall = null;
  activeTimeline = null;
  isActive.value = false;
  stopSound();
  sizes.off("show", handleWindowVisible);
};

export const leftDesktop = { init, destroy, getIsActive: () => isActive.value };
