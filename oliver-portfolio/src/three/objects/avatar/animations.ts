import { avatar } from ".";
import { avatarHologram } from "./hologram";
import { AnimationAction, AnimationMixer, LoopOnce, LoopPingPong } from "three";
import gsap from "gsap";
import { resources } from "../../../utils/resources";
import { sceneWeights } from "../../../animations/scenes";
import { face } from "./face";
import { sleepingSprite } from "../contact/sleeping-sprite";
import { playSound } from "../../../features/sounds/utils/sounds";
import { isFeatureEnabled } from "../../../utils/features";
import { stopSnoreRepetition } from "../../../features/sounds/core/contact";
import { camera } from "../../core/camera";

import type { AnimationClip, Object3D } from "three";

let mixer: AnimationMixer;
let activeAction: string | null = null;
const actions = new Map<string, AnimationAction>();
let isAwake = false;
const wavingStrength = { value: isFeatureEnabled("introWave") ? 1 : 0 };
let hologramMixer: AnimationMixer;
const hologramActions = new Map<string, AnimationAction>();

const init = () => {
  mixer = new AnimationMixer(avatar.getMesh() as Object3D);
  hologramMixer = new AnimationMixer(avatarHologram.getMesh() as Object3D);

  setupActions();
  setupHologramActions();

  // Let the camera follow the avatar as it wakes out of the sleeping framing.
  camera.setContactLift(contactFocusOffset);

  play("desktop-idle");
};

const getActionFromMesh = (name: string) => {
  const resource = resources.items["avatar-model"];
  const action = resource.animations.find((animation: AnimationClip) => animation.name === name);
  if (!action) throw new Error("[AvatarAnimations] Action not found");
  return action;
};

const setupActions = () => {
  //idle
  const desktopIdle = mixer.clipAction(getActionFromMesh("idle"));
  desktopIdle.loop = LoopPingPong;
  actions.set("desktop-idle", desktopIdle);
  desktopIdle.weight = 1;

  //t-idle
  const tIdle = mixer.clipAction(getActionFromMesh("t-idle"));
  tIdle.loop = LoopPingPong;
  actions.set("t-idle", tIdle);
  tIdle.weight = 0;
  tIdle.play();

  //left-desktop
  const leftDesktop = mixer.clipAction(getActionFromMesh("left-desktop"));
  leftDesktop.repetitions = 1;
  leftDesktop.clampWhenFinished = true;
  actions.set("left-desktop", leftDesktop);
  leftDesktop.weight = 0;

  //sleeping
  const sleeping = mixer.clipAction(getActionFromMesh("sleeping"));
  sleeping.loop = LoopPingPong;
  actions.set("sleeping", sleeping);
  sleeping.weight = 1;
  sleeping.play();

  //wake-up
  const wake = mixer.clipAction(getActionFromMesh("wake-up"));
  wake.repetitions = 1;
  wake.clampWhenFinished = true;
  actions.set("wake-up", wake);

  //contact-idle
  const contactIdle = mixer.clipAction(getActionFromMesh("contact-idle"));
  contactIdle.loop = LoopPingPong;
  actions.set("contact-idle", contactIdle);

  //wave
  const wave = mixer.clipAction(getActionFromMesh("wave"));
  wave.clampWhenFinished = true;
  wave.loop = LoopOnce;
  actions.set("wave", wave);
};

const setupHologramActions = () => {
  //idle
  const desktopIdle = hologramMixer.clipAction(getActionFromMesh("idle"));
  desktopIdle.loop = LoopPingPong;
  hologramActions.set("desktop-idle", desktopIdle);
  desktopIdle.weight = 1;
  desktopIdle.play();

  //t-idle
  const tIdle = hologramMixer.clipAction(getActionFromMesh("t-idle"));
  tIdle.loop = LoopPingPong;
  hologramActions.set("t-idle", tIdle);
  tIdle.weight = 0;
  tIdle.play();

  //left-desktop
  const leftDesktop = hologramMixer.clipAction(getActionFromMesh("left-desktop"));
  leftDesktop.repetitions = 1;
  leftDesktop.clampWhenFinished = true;
  hologramActions.set("left-desktop", leftDesktop);
  leftDesktop.weight = 0;

  //wave
  const wave = hologramMixer.clipAction(getActionFromMesh("wave"));
  wave.clampWhenFinished = true;
  wave.loop = LoopOnce;
  hologramActions.set("wave", wave);
};

const play = (name: string, transition: number = 0.5) => {
  if (activeAction === name) return;
  const newAction = actions.get(name);
  const newHologramAction = hologramActions.get(name);
  if (!newAction || !newHologramAction) throw new Error("[AvatarAnimations] Action not found");

  newAction.reset().play();
  newHologramAction.reset().play();

  if (activeAction) {
    const currentAction = actions.get(activeAction);
    if (currentAction) currentAction.crossFadeTo(newAction, transition);

    const currentHologramAction = hologramActions.get(activeAction);
    if (currentHologramAction) currentHologramAction.crossFadeTo(newHologramAction, transition);
  }

  activeAction = name;
};

const setWeight = (key: string, weight: number) => {
  const action = actions.get(key);
  if (action) action.weight = weight;
  const hologramAction = hologramActions.get(key);
  if (hologramAction) hologramAction.weight = weight;
};

const updateIntro = () => {
  // Only the contact camera uses this, so leaving it idle here is correct. It
  // is snapped back by `sleep()` when the scene is left for good.
  if (contactState === "asleep") contactFocusOffset.value = 0;
  // Away from the contact scene the sleeping clip must keep its weight, or the
  // avatar would stand up and open its eyes the moment the scene scrolls out of
  // view, and the next visit would find it already awake.
  const asleep = contactState === "asleep";
  const idle = asleep ? 0 : 1;
  setWeight("desktop-idle", (1 - avatar.tIdleIntensity.value) * (1 - wavingStrength.value) * idle);
  setWeight("left-desktop", (1 - avatar.tIdleIntensity.value) * (1 - wavingStrength.value) * idle);
  setWeight("t-idle", avatar.tIdleIntensity.value * idle);
  setWeight("sleeping", asleep ? 1 : 0);
  setWeight("contact-idle", 0);
  setWeight("wake-up", 0);
  setWeight("wave", wavingStrength.value * (1 - avatar.tIdleIntensity.value) * idle);
};

const wave = () => {
  //get wave duration from action
  const waveAction = actions.get("wave");
  const hologramWaveAction = hologramActions.get("wave");
  if (!waveAction) return;
  const tl = gsap.timeline();

  const waveDuration = waveAction.getClip().duration;
  waveAction.play();
  hologramWaveAction?.play();

  tl.add(face.wave());
  tl.fromTo(wavingStrength, { value: 1 }, { value: 0 }, waveDuration - 0.2);

  return tl;
};

/**
 * Which state the contact scene should be showing:
 *  - "asleep"   the sleeping clip is in charge
 *  - "waking"   wake-up plays once, then hands over to contact-idle
 *  - "waving"   the wave plays once on top of contact-idle
 *  - "awake"    contact-idle loops, nothing else
 *
 * `updateContact` derives the clip weights from this every frame. That is the
 * only reason the states exist: the contact scene used to force "wave" to
 * weight 0 on every frame, which would have swallowed the wave entirely.
 */
type ContactState = "asleep" | "waving" | "awake";
let contactState: ContactState = "asleep";
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
let waveTimer: ReturnType<typeof setTimeout> | null = null;

const clearTimers = () => {
  if (wakeTimer) {
    clearTimeout(wakeTimer);
    wakeTimer = null;
  }
  if (waveTimer) {
    clearTimeout(waveTimer);
    waveTimer = null;
  }
};

/**
 * Wakes the avatar, then waves once.
 *
 * This runs when the contact scene is actually looked at, not on load, so the
 * first thing a visitor sees is someone asleep. It is written to be repeatable:
 * scrolling away and back should not find a permanently awake avatar, and
 * should never leave a wave half-played. `sleep()` is the way back.
 */
const wakeUp = () => {
  if (isAwake) return;
  const sleepingAction = actions.get("sleeping");
  const wakeUpAction = actions.get("wake-up");
  if (!sleepingAction || !wakeUpAction) return;
  if (!actions.get("contact-idle")) return;

  isAwake = true;
  clearTimers();

  stopSnoreRepetition();
  playSound("gasp");

  // The eyes open at the start of the motion, which is what makes it read as
  // "this person just woke up" rather than "this person was already awake".
  face.wakeUp();
  sleepingSprite.hide();

  // `wake-up` carries the whole gesture: the head lifts and the right arm rises
  // about 83 degrees at the shoulder and 80 at the elbow, which is the wave. The
  // clip named `wave` belongs to the intro scene and stands the hips up by half
  // a metre, so playing it here threw the avatar out of the contact camera. One
  // clip, one gesture.
  contactState = "waving";
  wakeUpAction.reset().play();

  const wakeUpDuration = wakeUpAction.getClip().duration;

  // Hand the body back to idle once the gesture is done, so the avatar does not
  // stay frozen with its hand in the air.
  waveTimer = setTimeout(() => {
    waveTimer = null;
    contactState = "awake";
    wakeUpAction.stop();
  }, wakeUpDuration * 1000);
};

/**
 * Puts the avatar back to sleep so the next visit to the scene wakes it again.
 * Safe to call when the avatar is already asleep.
 */
const sleep = () => {
  if (!isAwake && contactState === "asleep") return;
  isAwake = false;
  clearTimers();

  actions.get("wake-up")?.stop();
  actions.get("wave")?.stop();
  hologramActions.get("wake-up")?.stop();
  hologramActions.get("wave")?.stop();

  contactState = "asleep";
  contactLift = 0;
  contactFocusOffset.value = 0;
  face.sleep();
  sleepingSprite.show();
};

/**
 * Observes the contact scene and sleeps or wakes the avatar as it enters and
 * leaves view. `intersectionRatio` is used rather than a bare boolean so that a
 * sliver of the scene at the edge of the screen does not count as "seen".
 */
/**
 * Where the contact camera is pointed, in the avatar's own space.
 *
 * `avatar/index.ts` moves the whole avatar to (0, -13, 0) for this scene, while
 * the camera aims at a fixed (0, -10.5, 0). That framing suits the sleeping
 * pose. Waking lifts the body by roughly three units, so the head leaves the
 * top of the screen. Rather than re-aim the camera permanently, which would
 * break the sleeping shot, the focus point travels with the avatar's own state.
 */
let contactLift = 0;
const contactFocusOffset = { value: 0 };

const WAKING_RATIO = 0.45;
const WAKING_DELAY = 1000;
let wakeDelay: ReturnType<typeof setTimeout> | null = null;

const observe = (target: Element | null) => {
  if (!target || typeof IntersectionObserver === "undefined") {
    // No observer support: behave as before and simply wake on arrival.
    wakeUp();
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const seen = entry.isIntersecting && entry.intersectionRatio >= WAKING_RATIO;
        if (seen) {
          // Roughly a second asleep after being noticed, then wake.
          if (isAwake || wakeDelay) return;
          wakeDelay = setTimeout(() => {
            wakeDelay = null;
            wakeUp();
          }, WAKING_DELAY);
        } else {
          if (wakeDelay) {
            clearTimeout(wakeDelay);
            wakeDelay = null;
          }
          sleep();
        }
      }
    },
    { threshold: [0, WAKING_RATIO, 0.75, 1] }
  );

  observer.observe(target);
  return observer;
};

const disconnect = (observer?: IntersectionObserver) => {
  observer?.disconnect();
  if (wakeDelay) {
    clearTimeout(wakeDelay);
    wakeDelay = null;
  }
  if (wakeTimer) {
    clearTimeout(wakeTimer);
    wakeTimer = null;
  }
  if (waveTimer) {
    clearTimeout(waveTimer);
    waveTimer = null;
  }
};

const updateContact = () => {
  const targetLift = contactState === "asleep" ? 0 : 1;
  contactLift += (targetLift - contactLift) * 0.08;
  contactFocusOffset.value = contactLift * 4.4;
  setWeight("desktop-idle", 0);
  setWeight("left-desktop", 0);
  setWeight("t-idle", 0);
  setWeight("wake-up", 0);
  setWeight("wave", 0);
  setWeight("sleeping", contactState === "asleep" ? 1 : 0);
  setWeight("contact-idle", contactState === "asleep" ? 0 : 1);
};

const update = () => {
  const isContact = sceneWeights.contact > 0.001;
  if (isContact) {
    updateContact();
  } else {
    updateIntro();
  }

  const delta = gsap.ticker.deltaRatio(60);
  mixer.update(delta / 60);
  hologramMixer.update(delta / 60);
};

export const animations = {
  init,
  play,
  actions,
  update,
  wakeUp,
  sleep,
  observe,
  disconnect,
  getIsAwake: () => isAwake,
  contactFocusOffset,
  wave,
};
