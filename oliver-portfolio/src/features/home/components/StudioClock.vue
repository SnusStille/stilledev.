<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { clockTime, solarDay } from "../../../three/objects/solarDay";
import { endDay, playing, previewTime, sampleInstant, playDay } from "../../../three/objects/daylight";
import { projectVisible } from "../../../composables/useRouteObserver";
import { openScreen } from "../../../three/objects/room/terminal";

const panel = ref<HTMLElement>();
const button = ref<HTMLButtonElement>();
const open = ref(false);
const now = ref(Date.now());
const current = computed(() => sampleInstant.value ?? now.value);
const clock = computed(() => clockTime(current.value));
const day = ref(solarDay(now.value));
const minute = computed(() => {
  const n = Math.floor((current.value - day.value.start) / 60000);
  return ((n % day.value.minutes) + day.value.minutes) % day.value.minutes;
});
const preview = computed(() => sampleInstant.value !== null);
const x = (n: number) => 8 + n / (day.value.minutes - 1) * 264;
const y = (height: number) => 44 - (height >= 0 ? 41 : 23) * height;
const position = computed(() => [x(minute.value), y(day.value.height(minute.value))]);
const arc = computed(() => day.value.points.map(p => x(p.minute)+","+y(p.altitude)).join(" "));
const daylight = computed(() => day.value.height(minute.value) >= 0);
const presets = computed(() => [
  ["Dawn", day.value.dawn], ["Dusk", day.value.dusk], ["Night", 0],
] as const);
const media = matchMedia("(prefers-reduced-motion: reduce)");
const reduced = ref(media.matches);
let timer = 0;
function refresh() {
  now.value = Date.now();
  if (now.value >= day.value.end || now.value < day.value.start) {
    day.value = solarDay(now.value);
    endDay();
  }
}
function select(n: number) {
  previewTime(day.value.timeAt(n));
}
function play() {
  if (playing.value) return previewTime(current.value);
  playDay(sampleInstant.value ?? Date.now());
}
function dismiss(e: Event) {
  if (!panel.value?.contains(e.target as Node)) open.value = false;
}
function close() {
  open.value = false;
  button.value?.focus({ preventScroll: true });
}
function edit() {
  close();
  openScreen(true);
}
function motion() {
  reduced.value = media.matches;
  if (reduced.value && playing.value) endDay();
}
watch(projectVisible, visible => {
  if (visible) { open.value = false; endDay(); }
});
onMounted(() => {
  timer = window.setInterval(refresh, 15000);
  document.addEventListener("visibilitychange", refresh);
  document.addEventListener("pointerdown", dismiss);
  document.addEventListener("focusin", dismiss);
  media.addEventListener("change", motion);
});
onUnmounted(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", refresh);
  document.removeEventListener("pointerdown", dismiss);
  document.removeEventListener("focusin", dismiss);
  media.removeEventListener("change", motion);
  endDay();
});
</script>

<template>
  <div ref="panel" class="sun-clock" @keydown.esc.stop="close" @click.stop>
    <button class="clock-toggle" ref="button" type="button" :aria-expanded="open"
      aria-controls="studio-time" :aria-label="'Gothenburg ' + clock + ' · Explore studio light'"
      @click="refresh(); open = !open">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <g v-if="daylight" class="sun">
          <circle cx="12" cy="12" r="4.25" fill="currentColor"/>
          <path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M4 20l3-3M17 7l3-3"/>
        </g>
        <path v-else d="M10 3a9 9 0 1 0 11 11A9 9 0 0 1 10 3ZM17 3v6m-3-3h6"/>
      </svg>
      <span>{{ clock }}</span>
      <span v-if="preview" class="preview-dot" aria-label="Preview"></span>
      <svg class="chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>
    </button>
    <section v-show="open" class="clock-panel" id="studio-time" aria-label="Studio light" data-lenis-prevent>
      <div class="title">Gothenburg <button type="button" :aria-pressed="!preview" @click="endDay">Live</button></div>
      <div class="sky-track">
        <svg viewBox="0 0 280 76" aria-hidden="true">
          <defs>
            <linearGradient id="studio-hour">
              <stop stop-color="#121732"/>
              <stop :offset="x(day.dawn)/280" stop-color="#dc815c"/>
              <stop offset=".5" stop-color="#55b5dc"/>
              <stop :offset="x(day.dusk)/280" stop-color="#e79562"/>
              <stop offset="1" stop-color="#221842"/>
            </linearGradient>
            <linearGradient id="studio-night" x2="0" y2="1">
              <stop stop-color="#04122c" stop-opacity=".89"/><stop offset=".6" stop-color="#0b1c35" stop-opacity="0"/>
              <stop offset="1" stop-color="#071527" stop-opacity=".9"/>
            </linearGradient>
          </defs>
          <rect width="280" height="76" rx="10" fill="url(#studio-hour)"/>
          <rect width="280" height="76" rx="10" fill="url(#studio-night)"/>
          <circle v-for="i in 37" :key="i" :cx="3+(i*137.5)%273" :cy="3+(i*23.4)%33" r=".65" fill="#ecffff" :opacity=".15+(i%6)/9"/>
          <path d="M0 43 12 40 23 37 31 39 40 38 51 41 80 44H165L174 43 186 41 194 43 202 41 211 44 227 40 240 39 259 36 272 40 280 41V46H0Z" fill="#0b2333"/>
          <path d="M0 46H280" stroke="#fdffff" stroke-opacity=".46"/>
          <path d="M32 49h32m6 0h5m5 2h13m-43 1h16m96-2h49m-29 3h7m30-5h11" stroke="#ffedd0" stroke-opacity=".5"/>
          <polyline :points="arc" fill="none" stroke="#efffff" stroke-dasharray="2 2" stroke-width=".95" opacity=".8"/>
          <path v-for="h in 23" :key="h" :d="'M'+(8+11*h)+' 76v-'+(h%6 ? 3 : 7)" stroke="#efffff" opacity=".6"/>
          <path :d="'M'+position[0]+' 0V76'" stroke="#fbffff" opacity=".6"/>
          <circle :cx="position[0]" :cy="position[1]" r="5.5" :fill="daylight?'#fff5b4':'#c6faff'" class="marker"/>
        </svg>
        <input type="range" min="0" :max="day.minutes-1" :value="minute" :aria-valuetext="clock"
          aria-label="Preview studio time" @input="select(+($event.target as HTMLInputElement).value)">
      </div>
      <div class="presets">
        <button type="button" v-for="[name, value] in presets" :key="name" :aria-pressed="preview && value===minute" @click="select(value)">{{ name }}</button>
      </div>
      <div class="foot">
        <button v-if="!reduced" type="button" @click="play">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path :d="playing ? 'M3 2h4v12H3zm6 0h4v12H9z' : 'M3 2l10 6-10 6Z'"/></svg>
          {{ playing ? "Pause" : "Play day" }}
        </button>
        <button type="button" @click="edit">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><rect x="1" y="2" width="14" height="10" rx="2"/><path d="M5 15h6m-3-3v3M4 8l2-2 2 2 3-3"/></svg>
          Art monitor
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.sun-clock {
  position:absolute;z-index:3;top:calc(var(--height-header)*.5 - 22px);right:var(--space-outer);pointer-events:auto;
  font:400 12px/1.1 var(--font-studio);text-transform:uppercase;letter-spacing:.055em;
  color:#e7fbff;
  button {display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit;color:inherit;background:transparent;border:none;border-radius:22px;min-height:38px;padding:0 12px;}
  button:focus-visible,.sky-track:focus-within {outline:2px solid #afffee;outline-offset:3px}
  button:is(:hover,[aria-pressed=true]) {background:#d6fffc1c;color:white}
  .clock-toggle,.clock-panel {border:1px solid #ccf9ff45;box-shadow:0 5px 25px #04142236;background:#071219e8;backdrop-filter:blur(16px)}
  .clock-toggle {height:44px;min-width:110px;gap:9px;font-size:14px}
  .clock-toggle svg {width:19px;color:#b9f1ff}
  .clock-toggle .chevron {width:15px;color:inherit}
  [aria-expanded=true] .chevron {transform:rotate(180deg)}
  .sun {color:#ffd191}
  .preview-dot {width:6px;aspect-ratio:1;border-radius:50%;background:#ffbf7f;box-shadow:0 0 9px #ffb264}
}
.clock-panel {
  position:absolute;top:calc(100% + 10px);right:0;width:min(316px,100vw - 2*var(--space-outer));box-sizing:border-box;
  background:linear-gradient(145deg,#102630fa,#050c18fa);border-radius:22px;padding:10px 15px 6px;
  max-height:calc(100dvh - var(--height-header) - 48px);overflow:auto;overscroll-behavior:contain;
  .title,.presets,.foot {display:flex;align-items:center;justify-content:space-between}
  .title {padding-left:4px;letter-spacing:.16em}
  .title button {gap:7px;letter-spacing:.05em}
  .title button::before {content:"";height:6px;aspect-ratio:1;border-radius:50%;background:#889ea9}
  .title button[aria-pressed=true] {background:none;color:#b9ffef}
  .title button[aria-pressed=true]::before {background:#89ffe1;box-shadow:0 0 9px #43ffcb}
  .sky-track {position:relative;margin:5px 0 9px;border-radius:10px}
  .sky-track svg {display:block;width:100%;height:auto;}
  .marker {filter:drop-shadow(0 0 5px #fff)}
  input {position:absolute;inset:0;width:100%;height:100%;margin:0;cursor:ew-resize;opacity:0;touch-action:pan-y}
  .presets {gap:4px}
  .presets button {border:1px solid #bfd9ef24;flex:1;padding:0 6px}
  .presets [aria-pressed=true] {background:#b3f8e9;color:#081427}
  .foot {margin-top:11px;border-top:1px solid #fff2;padding-top:5px}
  .foot button {color:#c6dde6;font-size:11px;letter-spacing:0;padding:0 8px;min-height:41px}
  .foot svg {width:15px;height:15px}
}
@media (prefers-reduced-motion:no-preference) {
  .clock-panel {animation:expand .28s cubic-bezier(.16,.88,.36,1) both;transform-origin:top right}
  @keyframes expand {from {opacity:0;transform:translateY(-8px) scale(.96)}}
}
</style>
