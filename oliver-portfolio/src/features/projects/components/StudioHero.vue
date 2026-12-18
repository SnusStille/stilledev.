<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { locale } from "../../../i18n/store";
import { t } from "../../../i18n/utils/translate";
import type { ProjectContent } from "../../../content/types";

const ecosystem = import.meta.env.VITE_STILLE_ECOSYSTEM === "development"
const { content, quick } = defineProps<{ content: ProjectContent; quick: boolean }>();
const media = computed(() => content.components?.find(item => item.type === "media")?.props);
const instrument = ref<HTMLElement>();
const film = ref<HTMLVideoElement>();
const paused = ref(true);
const controls = ref(false);
const selected = ref(0);
const inView = ref(false);
const userPaused = ref(false);
const autoplayBlocked = ref(false);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
const saveData = Boolean(connection?.saveData);
// Autoplay follows the user's preferences; pressing play is an explicit opt-in.
const allowPlayback = ref(!saveData && !reduced.matches);
const german = computed(() => locale.value === "de");
const playLabel = computed(() => german.value ? "Video abspielen" : "Play video");
const pauseLabel = computed(() => german.value ? "Video pausieren" : "Pause video");
const stages = computed(() => quick ? (german.value ? [
  ["Problem", "Erzähl BudAI, was nicht funktioniert. Bitte keine Passwörter oder Zugriffscodes senden."],
  ["Budget", "Nenne einen Höchstbetrag oder lass ihn offen. Gebühren für Domains und andere Dienste kommen separat hinzu."],
  ["Anfrage", "Prüfe die Zusammenfassung und gib deine E-Mail an. Oliver antwortet dir persönlich. Die Anfrage ist unverbindlich."],
] : [
  ["Problem", "Tell BudAI what you tried and where you got stuck. Keep passwords and access codes private."],
  ["Budget", "Set a spending limit, or say you’re unsure. Domain and other provider fees are separate."],
  ["Review", "Check the summary and add your email. Oliver will review the request personally. There’s no commitment."],
]) : german.value ? [
  ["Idee", "Was sollen Besucher auf deiner Website tun? BudAI fragt nach Stil, Funktionen und Schnittstellen."],
  ["Konzept", "Prüfe die Zusammenfassung, die Preisspanne in SEK und die voraussichtliche Lieferzeit."],
  ["Anfrage", "Erst nach deiner Bestätigung erhält Stilledev deine unverbindliche Anfrage zur persönlichen Prüfung."],
] : [
  ["Idea", "What should someone be able to do on your site? BudAI asks about design, features and integrations."],
  ["Brief", "Review the scope, an indicative price range in SEK and a delivery window. Edit anything in the chat."],
  ["Review", "Only send it when it feels right. Stilledev reviews your request personally. No order or payment is created."],
]);

let observer: IntersectionObserver | null = null;
let playRequest = 0;
let syncQueued = false;
let disposed = false;

function schedulePlaybackSync() {
  if (disposed || syncQueued) return;
  syncQueued = true;
  queueMicrotask(() => {
    syncQueued = false;
    if (!disposed) void syncPlayback();
  });
}

async function syncPlayback() {
  const video = film.value;
  if (!video) return;
  const request = ++playRequest;
  if (!inView.value || document.hidden || userPaused.value || !allowPlayback.value) {
    video.pause();
    return;
  }
  try {
    await video.play();
    if (request !== playRequest) {
      if (!inView.value || document.hidden || userPaused.value || !allowPlayback.value) video.pause();
      return;
    }
    autoplayBlocked.value = false;
  } catch {
    // pause() also rejects a pending play() promise with AbortError; only a
    // current request represents an actual autoplay/media failure.
    if (request !== playRequest) return;
    paused.value = true;
    autoplayBlocked.value = true;
  }
}

function toggleFilm() {
  const video = film.value;
  if (!video) return;
  if (video.paused) {
    allowPlayback.value = true;
    userPaused.value = false;
    autoplayBlocked.value = false;
    schedulePlaybackSync();
  } else {
    userPaused.value = true;
    schedulePlaybackSync();
  }
}
function onVisibility() { schedulePlaybackSync(); }
function onMotionChange() {
  userPaused.value = false;
  allowPlayback.value = !saveData && !reduced.matches;
  schedulePlaybackSync();
}
function onMediaError() {
  paused.value = true;
  autoplayBlocked.value = true;
}
watch([inView, userPaused, allowPlayback], schedulePlaybackSync);

onMounted(() => {
  if ("IntersectionObserver" in window && instrument.value) {
    observer = new IntersectionObserver(([entry]) => {
      inView.value = Boolean(entry?.isIntersecting);
    }, { rootMargin: "150px 0px", threshold: 0.05 });
    observer.observe(instrument.value);
  } else {
    inView.value = true;
  }
  document.addEventListener("visibilitychange", onVisibility);
  reduced.addEventListener?.("change", onMotionChange);
  schedulePlaybackSync();
});
onBeforeUnmount(() => {
  disposed = true;
  playRequest++;
  observer?.disconnect();
  document.removeEventListener("visibilitychange", onVisibility);
  reduced.removeEventListener?.("change", onMotionChange);
  film.value?.pause();
});
</script>

<template>
  <section class="studio-sky studio-hero">
    <div class="story">
      <p class="label"><i></i>{{ quick ? "02" : ecosystem ? "Studio" : "01" }}　/　Powered by BudAI</p>
      <h1>{{ quick ? "Quick" : "Custom" }}<br>{{ quick ? "Fixes" : "Websites" }}<span>.</span></h1>
      <p class="lead">{{ content.description }}</p>
      <div class="actions">
        <a :href="quick ? '/oliver-profile/studio/quick-fixes.html' : '/oliver-profile/studio/brief.html'" class="start" data-hoversound="hover">{{ german ? "Mit BudAI starten" : "Start with BudAI" }} <span aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 13L13 3M4 3H13V12"/></svg></span></a>
        <a v-if="ecosystem" :href="quick ? '/ecosystem/?mode=quick' : '/ecosystem/?mode=custom'" class="start">Try in Playground <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 13L13 3M4 3H13V12"/></svg></a>
        <button type="button" :data-copy-text="'https://stilledev.se/oliver-stille/project/' + (quick ? 'quick-fixes' : 'custom-websites')" :data-copy-done="t('project-link-copied')">{{ t("copy-project-link") }}</button>
        <span data-copy-feedback role="status"></span>
      </div>
    </div>
    <div ref="instrument" class="instrument" :class="{ paused, controls, autoplayBlocked }">
      <video v-if="media" ref="film" muted loop playsinline preload="none" :poster="media.poster" :src="media.src" :aria-label="media.alt"
        :controls="controls" @pause="paused = true" @play="paused = false" @error="onMediaError" />
      <div class="meridian" aria-hidden="true"></div>
      <div v-if="media" class="playback">
        <button type="button" class="playback-toggle" @click="toggleFilm" :aria-label="paused ? playLabel : pauseLabel">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path v-if="paused" d="M5 3.5L13 8L5 12.5Z"/><g v-else><rect x="4" y="3" width="2.5" height="10" rx=".5"/><rect x="9.5" y="3" width="2.5" height="10" rx=".5"/></g></svg>
        </button>
        <button type="button" @click="controls = !controls" :aria-pressed="controls">{{ controls ? (german ? 'Kontroller ausblenden' : 'Hide controls') : quick ? 'Power switch' : 'Signal loom' }}</button>
      </div>
    </div>
    <div class="process">
      <div class="stages">
        <button v-for="(step, i) in stages" :key="i" type="button" :aria-pressed="selected === i" @click="selected = i">
          <span>0{{ i + 1 }}</span> {{ step[0] }}
        </button>
      </div>
      <p aria-live="polite">{{ stages[selected]?.[1] }}</p>
    </div>
  </section>
</template>

<style scoped>
.studio-hero{width:100%;display:grid;grid-template-columns:52% 48%;align-items:center;padding:clamp(110px,15vh,185px) 8vw 48px;overflow:hidden;color:#f0f8fa;margin-bottom:32px}
.story{position:relative;z-index:2}
.label,.actions,.stages,.playback{display:flex;align-items:center;gap:18px;font:400 12px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase}
.label{color:var(--mist);gap:12px}
.label i{display:block;width:6px;height:6px;background:var(--mist);border-radius:50%;box-shadow:0 0 0 4px #a4ffea22,0 0 16px #91ffdc}
h1{font:var(--font-weight-bold) clamp(60px,8.35vw,158px)/.93 var(--font-studio);letter-spacing:-.05em;margin:24px 0}
h1 span,.stages button[aria-pressed=true],button:hover{color:var(--mist)}
.lead,.process p{font:var(--font-weight-light) clamp(16px,1.3vw,22px)/1.55 var(--font-studio);color:#c0d0d5;max-width:39ch;text-wrap:pretty}
.actions{margin-top:30px;flex-wrap:wrap;gap:12px 24px}
button,.start{background:none;border:0;color:inherit;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit;padding:0;min-height:44px}
.start{display:flex;align-items:center;gap:24px;padding:12px 21px;border-radius:32px;text-decoration:none;background:linear-gradient(112deg,#bbf8df,#99dede);color:#06181d;box-shadow:0 10px 38px #61f1cf20}
.start span{display:inline-flex;transition:transform .28s}
.start:hover span{transform:translate(3px,-3px)}
.actions button{color:#b4c8ce;font-size:11px}
.actions button:hover{color:white}
[data-copy-feedback]{max-width:100%;overflow-wrap:anywhere}
.instrument{display:grid;place-items:center;position:relative;aspect-ratio:1;width:100%;min-width:0}
.instrument video{position:absolute;width:135%;height:100%;max-width:none;object-fit:cover;mix-blend-mode:screen;mask-image:radial-gradient(ellipse 52% 54%,#000 46%,transparent 99%)}
.instrument.controls video{width:100%;height:auto;object-fit:contain;mix-blend-mode:normal;mask-image:none;z-index:2}
.playback{position:absolute;bottom:0;right:0;gap:9px;color:#c4e7e5;font-size:10px;z-index:3}
.playback-toggle{display:grid;place-items:center;border:1px solid #bceadd45;border-radius:50%;width:32px;min-height:32px}
.playback button:focus-visible,.stages button:focus-visible,.actions a:focus-visible,.actions button:focus-visible{outline:2px solid var(--mist);outline-offset:4px}
.process{position:relative;display:grid;grid-column:1/-1;grid-template-columns:52% 48%;align-items:center;margin-top:40px;padding-top:24px;border-top:1px solid #d5fff526}
.process p{font-size:16px;min-height:4.7em;max-width:48ch}
.stages{gap:clamp(16px,2.4vw,48px)}
.stages button{color:#9cb7bf;position:relative}
.stages span{display:block;margin-bottom:5px;font-size:10px}
.stages button[aria-pressed=true]::before{content:"";position:absolute;top:-8px;height:1px;width:100%;left:0;background:#b8fff0;box-shadow:0 0 9px var(--mist)}
@media(max-width:800px){
 .studio-hero{grid-template-columns:1fr;padding:94px 6vw 28px}
 .instrument{grid-row:1;width:min(64vw,30vh);justify-self:center}
 .playback{right:-9vw;bottom:5%}
 h1{font-size:clamp(50px,14vw,82px);margin:14px 0}
 .label{margin-top:14px;font-size:10px}
 .lead{max-width:50ch}
 .actions{margin-top:18px;font-size:11px;gap:12px}
 .start{padding:10px 15px;gap:12px}
 .process{grid-template-columns:1fr;gap:14px;margin-top:32px}
 .stages{justify-content:space-between}
 .process p{font-size:15px}
}
@media(prefers-reduced-motion:reduce){.start span{transition:none}}
</style>
