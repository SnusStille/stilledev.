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

import type { AnimationClip, Object3D } from "three";

let mixer: AnimationMixer;
let activeAction: string | null = null;
const actions = new Map<string, AnimationAction>();
let isAwake = false;
let handOverCall: gsap.core.Tween | null = null;
let wakeUpActive = false;
const wavingStrength = { value: isFeatureEnabled("introWave") ? 1 : 0 };
let hologramMixer: AnimationMixer;
const hologramActions = new Map<string, AnimationAction>();

const init = () => {
  mixer = new AnimationMixer(avatar.getMesh() as Object3D);
  hologramMixer = new AnimationMixer(avatarHologram.getMesh() as Object3D);

  setupActions();
  setupHologramActions();

  play("desktop-idle");

  wave();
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
  setWeight("desktop-idle", (1 - avatar.tIdleIntensity.value) * (1 - wavingStrength.value));
  setWeight("left-desktop", (1 - avatar.tIdleIntensity.value) * (1 - wavingStrength.value));
  setWeight("t-idle", avatar.tIdleIntensity.value);
  setWeight("sleeping", 0);
  setWeight("contact-idle", 0);
  setWeight("wake-up", 0);
  setWeight("wave", wavingStrength.value * (1 - avatar.tIdleIntensity.value));
};

const wave = () => {
  //get wave duration from action
  const waveAction = actions.get("wave");
  const hologramWaveAction = hologramActions.get("wave");
  if (!waveAction) return;
  const tl = gsap.timeline();

  const waveDuration = waveAction.getClip().duration;
  waveAction.reset().play();
  hologramWaveAction?.reset().play();

  tl.add(face.wave());
  tl.fromTo(wavingStrength, { value: 1 }, { value: 0 }, waveDuration - 0.2);

  return tl;
};

const wakeUp = () => {
  if (isAwake) return;
  const sleepingAction = actions.get("sleeping");
  const wakeUpAction = actions.get("wake-up");
  const contactIdleAction = actions.get("contact-idle");
  if (!sleepingAction || !wakeUpAction || !contactIdleAction) return;
  isAwake = true;

  stopSnoreRepetition();
  playSound("gasp");

  // The weights do the blending, not the crossFade.
  //
  // crossFadeTo schedules a weight ramp for the duration given, but the tick
  // loop writes every action's weight from updateContact() on the same frame.
  // The two fight, and whichever ran last won — on some frames the sleeping
  // clip was back at full weight with the wake-up clip on top of it, which is
  // the pose blowing apart. Setting the targets here and letting update() hold
  // them steady is what makes the transition stable.
  wakeUpActive = true;
  sleepingAction.setEffectiveWeight(0);
  wakeUpAction.setEffectiveWeight(1);
  contactIdleAction.setEffectiveWeight(0);
  wakeUpAction.reset().play();

  // The hand-over is driven by the mixer clock through a timed call on the same
  // ticker that drives the mixer. A bare setTimeout kept running after the
  // component unmounted, reaching into a torn-down mixer and leaving the rig
  // in a half-faded state — which is one way he ends up invisible.
  const wakeUpDuration = wakeUpAction.getClip().duration;
  handOverCall?.kill();
  handOverCall = gsap.delayedCall(wakeUpDuration, () => {
    handOverCall = null;
    if (!isAwake) return;
    wakeUpActive = false;
    wakeUpAction.setEffectiveWeight(0);
    contactIdleAction.reset().play();
    contactIdleAction.setEffectiveWeight(1);
  });

  face.wakeUp();
  sleepingSprite.hide();
};

// Tearing the scene down and building it again (which happens on every route
// change and every hot reload) used to leave isAwake true while the freshly
// created actions were all at their default weights. The result was an avatar
// that thought it had already woken, so nothing ever moved, and a sleeping
// sprite that had been hidden and never shown again.
const reset = () => {
  handOverCall?.kill();
  handOverCall = null;
  isAwake = false;
  wakeUpActive = false;
  // Contact mounts after the mixers. Keep their live clip bindings when
  // resetting the sleep cycle or scrolling can no longer change the pose.
};

const destroy = () => {
  reset();
  mixer?.stopAllAction();
  hologramMixer?.stopAllAction();
  activeAction = null;
  actions.clear();
  hologramActions.clear();
};

// Weights inside the contact scene depend on whether he is still asleep.
//
// The old version set sleeping, contact-idle and wake-up all to 1 at once.
// Three clips on the same skeleton at full weight do not blend, they fight:
// whichever the mixer writes last wins that frame, which is why the pose
// flickered and why the arm never settled into a wave. Only one of them may
// carry weight at a time, and the mixer cannot be trusted to pick.
const updateContact = () => {
  setWeight("desktop-idle", 0);
  setWeight("left-desktop", 0);
  setWeight("t-idle", 0);
  setWeight("wave", 0);

  if (!isAwake) {
    setWeight("sleeping", 1);
    setWeight("contact-idle", 0);
    setWeight("wake-up", 0);
    return;
  }

  setWeight("sleeping", 0);

  // Awake: wake-up must actually carry weight while it plays. Writing
  // contact-idle at 1 on every frame from the start used to zero the wake-up
  // clip on its second frame, so the body snapped straight into idle while the
  // face played the waking sequence.
  if (wakeUpActive) {
    setWeight("wake-up", 1);
    setWeight("contact-idle", 0);
    return;
  }

  setWeight("wake-up", 0);
  setWeight("contact-idle", 1);
};

const update = () => {
  const isContact = sceneWeights.contact > 0.001;
  if (isContact) {
    // Restoring a deep scroll can fire ScrollTrigger before the clips load.
    if (!isAwake && sceneWeights.contact >= .55) wakeUp();
    updateContact();
  } else {
    updateIntro();
  }

  const delta = gsap.ticker.deltaRatio(60);
  mixer.update(delta / 60);
  hologramMixer.update(delta / 60);
};

export const animations = { init, play, actions, update, wakeUp, wave, reset, destroy, getIsAwake: () => isAwake };
