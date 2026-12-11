import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { sceneWeightsInOut } from "../scenes";
import { animations } from "../../three/objects/avatar/animations";
import { sleepingSprite } from "../../three/objects/contact/sleeping-sprite";

let inTl: gsap.core.Timeline | null = null;
let outTl: gsap.core.Timeline | null = null;
let wakeTrigger: ScrollTrigger | null = null;

// Waking is a one-way event per visit to the scene: he sleeps until the contact
// scene is reached, then wakes and waves once.
//
// Driven by a ScrollTrigger rather than by watching sceneWeights in the tick
// loop: the weight is a continuous number that crosses the same threshold many
// times while the user scrubs, and waking must not replay on every crossing.
//
// The flag lives here and is cleared in setup(), not only in destroy(). If the
// rig is rebuilt (route change, hot reload) without the scroll triggers being
// torn down in the same order, a stale flag meant the avatar was asked to wake
// while the scene still showed him asleep — one clip faded out, the other
// never came in, and he was a pile of moving parts for a few frames.
let hasWoken = false;
let waveCall: gsap.core.Tween | null = null;

const wake = () => {
  if (hasWoken) return;
  hasWoken = true;
  animations.wakeUp();
  // The wave follows the wake-up clip rather than starting on top of it, so
  // the two never fight over the same arm. The wake-up clip is 0.83s.
  waveCall?.kill();
  waveCall = gsap.delayedCall(0.9, () => {
    waveCall = null;
    if (!hasWoken) return;
    animations.wave();
  });
};

const setup = (contact: HTMLElement) => {
  // A scene that is being set up is a scene that has not woken yet. Putting the
  // rig back into its sleeping state here — and showing the sleep sprite again —
  // is what keeps a rebuild from inheriting the previous visit's state.
  animations.reset();
  sleepingSprite.show();
  hasWoken = false;

  inTl = gsap.timeline({
    scrollTrigger: {
      trigger: contact,
      start: "top bottom",
      end: "bottom bottom",
      scrub: true,
    },
  });

  inTl.fromTo(sceneWeightsInOut.contact, { in: 0 }, { in: 1, duration: 1, ease: "none" }, 0);

  // Wake once the scene is genuinely on screen — half-way in, not the moment a
  // single pixel appears — so the user is looking at him when it happens.
  wakeTrigger = ScrollTrigger.create({
    trigger: contact,
    start: "top center",
    once: true,
    onEnter: wake,
  });

  outTl = gsap.timeline({
    scrollTrigger: {
      trigger: contact,
      start: "bottom bottom",
      end: "bottom top",
      scrub: true,
    },
  });
  outTl.fromTo(sceneWeightsInOut.contact, { out: 0 }, { out: 1, duration: 1, ease: "none" }, 0);
};

const destroy = () => {
  inTl?.kill();
  inTl = null;
  outTl?.kill();
  outTl = null;
  if (wakeTrigger) {
    wakeTrigger.kill();
    wakeTrigger = null;
  }
  // Pending calls must not outlive the triggers that scheduled them; a wave
  // landing after teardown reaches into a destroyed mixer.
  waveCall?.kill();
  waveCall = null;
  hasWoken = false;
  animations.reset();
};

export const contact = { setup, destroy };
