import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { sceneWeightsInOut } from "../scenes";
import { animations } from "../../three/objects/avatar/animations";

let inTl: gsap.core.Timeline | null = null;
let outTl: gsap.core.Timeline | null = null;
let wakeTrigger: ScrollTrigger | null = null;

// Waking is a one-way event: he sleeps until the contact scene is reached, then
// wakes and waves once. Everything after that is the idle loop.
//
// This is driven by a ScrollTrigger rather than by watching sceneWeights in the
// tick loop: the weight is a continuous number that crosses the same threshold
// many times while the user scrubs back and forth, and waking must not replay.
let hasWoken = false;

const wake = () => {
  if (hasWoken) return;
  hasWoken = true;
  animations.wakeUp();
  // The wave plays after the wake-up clip settles, so the two do not overlap
  // and fight over the same arm. 0.9s is a little past the 0.83s wake-up clip.
  gsap.delayedCall(0.9, () => animations.wave());
};

const setup = (contact: HTMLElement) => {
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
  if (inTl) {
    inTl.kill();
    inTl = null;
  }
  if (outTl) {
    outTl.kill();
    outTl = null;
  }
  if (wakeTrigger) {
    wakeTrigger.kill();
    wakeTrigger = null;
  }
  hasWoken = false;
};

export const contact = { setup, destroy };
