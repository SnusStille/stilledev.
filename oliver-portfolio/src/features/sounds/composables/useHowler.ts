import { onMounted, onUnmounted, watch, ref } from "vue";
import gsap from "gsap";
import { Howler } from "howler";
import { lerp } from "../../../utils/math";
import { isFeatureEnabled } from "../../../utils/features";
import { embeddedPortfolio, notifyScene, sceneMusic } from "../../../composables/scenePortfolio";
import { projectId } from "../../../composables/useRouteObserver";
import { tick as contactTick, stopSnoreRepetition } from "../core/contact";
import { tick as roomTick } from "../core/room";
import { sounds } from "../definitions/sounds";
import { sprites } from "../definitions/sprites";
import { getSoundsHowl, playSound } from "../utils/sounds";

import type { SoundKey } from "../types";

export const howlerUnlocked = ref(false);
export const soundsEnabled = ref(false);

const muteKey = "stilledev.session-muted";

declare global {
  interface Window {
    StilledevPreferences?: {
      readMuted(): boolean | undefined;
      setMuted(muted: boolean): void;
    };
  }
}

Howler.volume(0);

function savedMute() {
  try {
    if (sessionStorage.getItem(muteKey) === "1") return true;
  } catch {
    // The preference can still be read when browser storage is disabled.
  }
  return window.StilledevPreferences?.readMuted() === true;
}

function unlockAudio() {
  const context = Howler.ctx;
  if (!context || context.state === "running") {
    howlerUnlocked.value = true;
    return;
  }
  void context.resume().then(() => { howlerUnlocked.value = true; }).catch(() => {});
}

export function toggleSounds() {
  const parent = sceneMusic();
  if (parent) { parent.toggle(); return; }
  const enabled = !(howlerUnlocked.value && soundsEnabled.value);
  soundsEnabled.value = enabled;
  window.StilledevPreferences?.setMuted(!enabled);
  try {
    if (enabled) sessionStorage.removeItem(muteKey);
    else sessionStorage.setItem(muteKey, "1");
  } catch {
    // The current page still respects the change.
  }
  if (enabled) unlockAudio();
}

export const useHowler = () => {
  let lastWheelGesture = -Infinity;
  let lastWheelSound = -Infinity;

  const tick = () => {
    if (!howlerUnlocked.value) return;
    if (!embeddedPortfolio) {
      contactTick();
      roomTick();
    }

    const target = (sceneMusic()?.isPlaying() ?? soundsEnabled.value) ? 1 : 0;
    const current = Howler.volume();
    const next = Math.abs(current - target) < 0.005 ? target : lerp(current, target, target ? 0.035 : 0.12);
    if (current !== next) Howler.volume(next);
  };

  const startAudio = (event: Event) => {
    if (howlerUnlocked.value || !event.isTrusted ||
        (event.target instanceof Element && event.target.closest("[data-portfolio-sound], video[controls]"))) return;
    sceneMusic()?.activate();
    if (savedMute()) return;
    soundsEnabled.value = true;
    unlockAudio();
  };

  const handleKeyPress = (event: KeyboardEvent) => {
    if (event.code === "KeyM" && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey &&
        !(event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]"))) {
      toggleSounds();
    } else {
      startAudio(event);
    }
  };

  const handleWheel = (event: WheelEvent) => {
    if (!soundsEnabled.value || !howlerUnlocked.value || event.ctrlKey || !event.deltaY) return;
    const now = performance.now();
    const startsGesture = now - lastWheelGesture > 700;
    lastWheelGesture = now;
    if (!startsGesture || now - lastWheelSound < 2400 || sceneMusic()?.isPlaying() === false) return;
    lastWheelSound = now;
    playSound("mouseWheel");
  };

  const updateMediaMute = () => {
    const playingVideo = Array.from(document.querySelectorAll<HTMLVideoElement>("video[controls]"))
      .some(video => !video.paused && !video.ended && !video.muted && video.volume > 0);
    Howler.mute(document.hidden || playingVideo);
    notifyScene("stilledev-portfolio-media", { playing: playingVideo });
  };
  const mediaEvents = ["play", "pause", "ended", "volumechange"] as const;

  watch(projectId, updateMediaMute, { flush: "post" });

  onMounted(() => {
    if (!isFeatureEnabled("sounds")) return;
    if (embeddedPortfolio) {
      sprites.room.howl.mute(true);
      sprites.contact.howl.mute(true);
    }
    gsap.ticker.add(tick);
    window.addEventListener("click", startAudio);
    window.addEventListener("keydown", handleKeyPress);
    window.addEventListener("wheel", handleWheel, { passive: true });
    document.addEventListener("visibilitychange", updateMediaMute);
    for (const event of mediaEvents) document.addEventListener(event, updateMediaMute, true);
    for (const howl of new Set((Object.keys(sounds) as SoundKey[]).map(getSoundsHowl))) {
      howl.load();
    }
  });

  onUnmounted(() => {
    if (!isFeatureEnabled("sounds")) return;
    gsap.ticker.remove(tick);
    window.removeEventListener("click", startAudio);
    window.removeEventListener("keydown", handleKeyPress);
    window.removeEventListener("wheel", handleWheel);
    document.removeEventListener("visibilitychange", updateMediaMute);
    for (const event of mediaEvents) document.removeEventListener(event, updateMediaMute, true);
    stopSnoreRepetition();
  });
};
