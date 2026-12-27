<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { locale } from "../../../i18n/store";
import { lenis } from "../../../composables/useScroll";

const german = computed(() => locale.value === "de");
const directions = [
  { id: "folio", name: "Editorial", title: "Forma", sub: "Objects in light", caption: "#1   /   Ceramic studies", de: "Ein ruhiger Auftritt mit Serifenschrift, warmem Papier und großzügigem Bildraum.", en: "Warm paper, fine serif type and room for photography. For portfolios and independent studios." },
  { id: "signal", name: "Immersive", title: "Tidal", sub: "An ocean of sound", caption: "#2   /   Sound archive", de: "Dunkles Glas, Leuchten und Bewegung. Für Marken, deren Geschichte man erleben soll.", en: "Dark glass, luminous detail and motion. For a brand with a story to explore." },
  { id: "graphic", name: "Graphic", title: "Offset", sub: "Move outside", caption: "#3   /   Collection", de: "Kräftige Farben und ein klares Raster für Produkte und neue Kollektionen.", en: "Bold colour, a tight grid and a direct path to products. For collections and new releases." },
] as const;
type Direction = (typeof directions)[number];
type DirectionId = Direction["id"];

const selected = ref(0);
const compareId = ref<DirectionId>("signal");
const comparing = ref(false);
const mobile = ref(false);
const section = ref<HTMLElement>();
const choice = computed(() => directions[selected.value]!);
const comparison = computed(() => directions.find(item => item.id === compareId.value) ?? directions[1]);
const alternatives = computed(() => directions.filter(item => item.id !== choice.value.id));
const panels = computed<Direction[]>(() => comparing.value ? [choice.value, comparison.value] : [choice.value]);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let ready = false;
let scrollFrame = 0;

function selectDirection(index: number) {
  const previous = choice.value.id;
  selected.value = index;
  if (choice.value.id === compareId.value) compareId.value = previous;
}

function stateHash() {
  const params = new URLSearchParams({ style: choice.value.id });
  if (comparing.value) params.set("compare", comparison.value.id);
  if (mobile.value) params.set("view", "mobile");
  return "#" + params.toString();
}
const shareUrl = computed(() => "https://stilledev.se/oliver-stille/project/custom-websites" + stateHash());
const copiedLabel = computed(() => german.value ? "Stil-Link kopiert" : "Style link copied");

function syncHash() {
  if (!ready) return;
  const hash = stateHash();
  if (location.hash === hash) return;
  history.replaceState(history.state, "", location.pathname + location.search + hash);
}

function scrollToStudio() {
  const target = section.value;
  if (!target) return;
  if (lenis.value) lenis.value.scrollTo(target, { immediate: true, offset: -24 });
  else target.scrollIntoView({ block: "start" });
}

function applyHash(scroll = false) {
  const params = new URLSearchParams(location.hash.slice(1));
  const id = params.get("style");
  const index = directions.findIndex(item => item.id === id);
  if (index < 0) return false;
  selected.value = index;
  const second = params.get("compare") as DirectionId | null;
  const validSecond = second && second !== id && directions.some(item => item.id === second);
  comparing.value = Boolean(validSecond);
  if (validSecond) compareId.value = second;
  else if (compareId.value === id) compareId.value = directions.find(item => item.id !== id)!.id;
  mobile.value = params.get("view") === "mobile";
  if (scroll) {
    void nextTick(() => {
      cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        scrollToStudio();
      });
    });
  }
  return true;
}
function onHashChange() { applyHash(true); }
watch([selected, compareId, comparing, mobile], () => { syncHash(); resetTilt(); }, { flush: "post" });

// Pointer tilt is capped at one style write per animation frame. Bounds are
// cached until scroll, resize or a panel layout change, not read on every event.
type TiltState = { frame: number; x: number; y: number; rect?: DOMRect };
const tiltStates = new WeakMap<HTMLElement, TiltState>();
const activeBoards = new Set<HTMLElement>();
function stateFor(element: HTMLElement) {
  let state = tiltStates.get(element);
  if (!state) {
    state = { frame: 0, x: 0, y: 0 };
    tiltStates.set(element, state);
  }
  activeBoards.add(element);
  return state;
}
function primeTilt(event: PointerEvent) {
  if (event.pointerType !== "mouse" || reducedMotion.matches) return;
  const element = event.currentTarget as HTMLElement;
  stateFor(element).rect = element.getBoundingClientRect();
}
function tilt(event: PointerEvent) {
  if (event.pointerType !== "mouse" || reducedMotion.matches) return;
  const element = event.currentTarget as HTMLElement;
  const state = stateFor(element);
  state.x = event.clientX;
  state.y = event.clientY;
  if (state.frame) return;
  state.frame = requestAnimationFrame(() => {
    state.frame = 0;
    const box = state.rect ?? (state.rect = element.getBoundingClientRect());
    if (!box.width || !box.height) return;
    element.style.setProperty("--rx", (0.5 - (state.y - box.top) / box.height) * 10 + "deg");
    element.style.setProperty("--ry", ((state.x - box.left) / box.width - 0.5) * 12 + "deg");
  });
}
function restBoard(element: HTMLElement) {
  const state = tiltStates.get(element);
  if (state?.frame) cancelAnimationFrame(state.frame);
  if (state) { state.frame = 0; state.rect = undefined; }
  element.style.removeProperty("--rx");
  element.style.removeProperty("--ry");
  activeBoards.delete(element);
}
function rest(event: PointerEvent) { restBoard(event.currentTarget as HTMLElement); }
function resetTilt() { [...activeBoards].forEach(restBoard); }
function clearBounds() { activeBoards.forEach(element => { const state = tiltStates.get(element); if (state) state.rect = undefined; }); }
function onMotionPreference() { if (reducedMotion.matches) resetTilt(); }

onMounted(() => {
  applyHash(true);
  ready = true;
  window.addEventListener("hashchange", onHashChange);
  window.addEventListener("resize", clearBounds, { passive: true });
  window.addEventListener("scroll", clearBounds, { passive: true });
  reducedMotion.addEventListener?.("change", onMotionPreference);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(scrollFrame);
  resetTilt();
  window.removeEventListener("hashchange", onHashChange);
  window.removeEventListener("resize", clearBounds);
  window.removeEventListener("scroll", clearBounds);
  reducedMotion.removeEventListener?.("change", onMotionPreference);
});
</script>

<template>
  <section class="directions" id="style-studio" ref="section" aria-labelledby="direction-title">
    <div class="copy">
      <small>02　/　{{ german ? 'Stil wählen' : 'Art direction' }}</small>
      <h2 id="direction-title">{{ german ? "Dein Stil" : "Find your look" }}<span>.</span></h2>
      <div class="options" role="group" :aria-label="german ? 'Stilrichtung' : 'Design direction'">
        <button v-for="(sample,i) in directions" :key="sample.id" type="button" :aria-pressed="selected === i" @click="selectDirection(i)">
          <i :class="sample.id"></i>{{ sample.name }}
        </button>
      </div>
      <p aria-live="polite">{{ german ? choice.de : choice.en }}</p>
      <div class="studio-tools">
        <button class="compare-toggle" type="button" :aria-pressed="comparing" :aria-controls="comparing ? 'compare-select' : undefined" @click="comparing = !comparing">
          {{ german ? "Vergleichen" : "Compare" }}
        </button>
        <label v-if="comparing" for="compare-select">
          <span>{{ german ? "Mit" : "With" }}</span>
          <select id="compare-select" v-model="compareId">
            <option v-for="sample in alternatives" :key="sample.id" :value="sample.id">{{ sample.name }}</option>
          </select>
        </label>
      </div>
      <a :href="'/oliver-profile/studio/brief.html#style='+choice.id">{{ german ? "Mit diesem Stil starten" : "Use this style with BudAI" }}
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><path d="M2 14L14 2M3 2H14V13"/></svg>
      </a>
      <div class="share-style">
        <button type="button" :data-copy-text="shareUrl" :data-copy-done="copiedLabel">{{ german ? "Stil-Link kopieren" : "Copy style link" }}</button>
        <span data-copy-feedback role="status"></span>
      </div>
    </div>
    <div class="display">
      <div class="previews" :class="{ comparing, mobile }">
        <figure v-for="panel in panels" :key="panel.id" class="preview">
          <figcaption><span>{{ panel.name }}</span><small v-if="comparing">{{ comparing ? (german ? 'Vergleich' : 'Comparison') : '' }}</small></figcaption>
          <div class="bench" @pointerenter="primeTilt" @pointermove="tilt" @pointerleave="rest" @pointercancel="rest">
            <div class="window" :class="[panel.id, {phone: mobile}]" aria-hidden="true">
              <div class="bar"><span></span><i></i><b></b></div>
              <div class="page" :key="panel.id + (mobile ? '-phone' : '-desktop')">
                <div class="object"><i v-for="n in 35" :key="n" :style="{ '--n': n }"></i></div>
                <div class="mast">{{ panel.caption }}<i></i></div>
                <strong>{{ panel.title }}<sup>✳</sup></strong>
                <div class="mini">{{ panel.sub }}<span>0{{ directions.findIndex(d => d.id === panel.id)+1 }} — 03</span></div>
              </div>
            </div>
          </div>
        </figure>
      </div>
      <div class="device" role="group" :aria-label="german ? 'Vorschaugröße' : 'Preview viewport'">
        <button type="button" :aria-pressed="!mobile" @click="mobile=false">Desktop</button>
        <button type="button" :aria-pressed="mobile" @click="mobile=true">{{ german ? "Mobil" : "Mobile" }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Artwork-only face for the Signal website mockup; never used by Labs UI. */
@font-face{font-family:DirectionPreviewSans;src:url("/oliver-profile/fonts/urbanist-900.woff2") format("woff2");font-weight:900;font-style:normal;font-display:swap}
.directions{box-sizing:border-box;display:grid;grid-template-columns:42% 58%;align-items:center;width:100%;padding:5vw 7vw 7vw;color:#e3eff1;background:radial-gradient(ellipse at 75% 47%,#223b42,transparent 54%),#080f14;scroll-margin-top:24px}
.copy{display:grid;align-content:center;justify-items:start;gap:20px;min-width:0;padding-right:2vw}
small,.options,.device,.copy a,.studio-tools,.share-style{font:400 12px/1.45 nbarchitekt,monospace;text-transform:uppercase;letter-spacing:.065em}
small,h2 span{color:#a7e6df}
h2{font:var(--font-weight-bold) clamp(40px,5vw,110px)/.98 var(--font-studio);letter-spacing:-.04em}
.options,.device{display:flex;flex-wrap:wrap;gap:20px}
button{color:#9cb0b4;display:inline-flex;align-items:center;gap:9px;min-height:44px;background:none;border:0;border-bottom:1px solid transparent;padding:0;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit}
button:hover,button[aria-pressed=true]{color:white;border-color:#94d8d1}
button:focus-visible,select:focus-visible,.copy a:focus-visible{outline:2px solid #a7e6df;outline-offset:4px}
.options i{width:11px;height:11px;border-radius:50%;background:var(--paper);box-shadow:inset 0 0 0 1px #fff3}
.options .signal{background:#58b9f4}
.options .graphic{background:#fe683e}
.copy p{color:#c6d6d9;font:var(--font-weight-light) 17px/1.55 var(--font-studio);max-width:min(36ch,90%);min-height:4.7em;margin:0}
.copy a{display:flex;align-items:center;gap:18px;color:#c0f6ea;text-decoration:none;padding:12px 0;border-bottom:1px solid #c0f6ea69}
.copy a:hover{color:white}
.studio-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px;min-height:44px}
.studio-tools label{display:inline-flex;align-items:center;gap:8px;color:#9cb0b4}
.studio-tools select{min-height:38px;max-width:150px;padding:0 28px 0 10px;border:1px solid #94d8d155;border-radius:4px;background:#0d1b22;color:#e3eff1;font:inherit;text-transform:uppercase;letter-spacing:inherit}
.share-style{display:flex;align-items:center;flex-wrap:wrap;gap:4px 14px;font-size:11px}
.share-style [data-copy-feedback]{max-width:32ch;color:#a7e6df;font-size:10px;overflow-wrap:anywhere;user-select:text;text-transform:none}
.display{min-width:0}
.previews{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.previews.comparing{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.preview{min-width:0;margin:0}
.preview figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;color:#c6d6d9;font:400 11px/1.3 nbarchitekt,monospace;letter-spacing:.08em;text-transform:uppercase}
.preview figcaption small{color:#78969e;font-size:9px}
.device{justify-content:center;margin-top:12px}
.bench{width:100%;aspect-ratio:1.45;display:grid;place-items:center;perspective:1050px}
.window{width:95%;aspect-ratio:1.58;transform:rotateX(var(--rx,5deg)) rotateY(var(--ry,-8deg));border:1px solid #c2effa85;background:#0f1c25;overflow:hidden;border-radius:14px;box-shadow:-5px 6px 0 #465865,-10px 24px 48px #020508a6;position:relative;container-type:inline-size}
.phone{width:34%;aspect-ratio:.52;transform:rotateX(var(--rx,1deg)) rotateY(var(--ry,9deg));border-radius:24px;box-shadow:0 0 0 4px #0f1721,0 0 0 5px #6f868f,0 18px 34px #050d15}
.comparing .phone{width:46%}
.previews.comparing.mobile .bench{aspect-ratio:1.05}
.bar,.mast,.mini{display:flex;align-items:center;justify-content:space-between}
.bar{height:8%;background:linear-gradient(110deg,#374550,#0c161b);padding:0 4%}
.bar span{width:1cqw;height:1cqw;background:#bcd3de;border-radius:50%;box-shadow:2cqw 0 #869fae,4cqw 0 #6e8994}
.bar i{width:24%;height:35%;background:#0004;border-radius:20px}
.bar b{width:4%}
.phone .bar{position:absolute;background:#111;width:31%;height:4%;z-index:1;left:34.5%;top:3%;border-radius:32px}
.phone .bar *{display:none}
.folio{--paper:#ece4d3;--ink:#46322d}
.signal{--paper:#070e29;--ink:#dafdf7}
.graphic{--paper:#fe683e;--ink:#1d120e}
.page{height:92%;background:var(--paper);color:var(--ink);isolation:isolate;overflow:hidden;padding:5%;display:flex;flex-direction:column;justify-content:space-between;position:relative}
.page::after{content:"";position:absolute;inset:0;background:url('/oliver-profile/studio/grain.svg');opacity:.23;pointer-events:none}
.phone .page{height:100%;padding:20% 8% 10%}
.mast,.mini{font:400 2.1cqw/1 nbarchitekt,monospace;letter-spacing:.04em}
.mast i{width:5%;border-block:1px solid;height:1.3cqw}
.mini{border-top:1px solid;padding-top:3%}
strong{font:italic 400 19cqw/1 Georgia,serif;letter-spacing:-.09em}
sup{font:400 .16em Arial;vertical-align:top;display:inline-block;margin:.9em 0 0 .45em}
.window.signal strong{font:900 19cqw/.95 DirectionPreviewSans,sans-serif;letter-spacing:-.065em}
.graphic strong{font:900 14cqw/.93 Arial,sans-serif;text-transform:uppercase;letter-spacing:-.096em}
.object{position:absolute;inset:0;z-index:-1;perspective:900px;transform-style:preserve-3d}
.object i{display:block;position:absolute;left:71%;top:47%;width:40%;aspect-ratio:1;border-radius:50%;background:linear-gradient(125deg,#563e32,#fffcdf 32%,#8c624c 68%,#291e1a);box-shadow:0 1px 3px #44281b4d;transform:translate(-50%,calc(-85% + var(--n)*2%)) rotateX(68deg) scale(calc(.78 + .22 * sin(var(--n)*.21rad)))}
.signal .object i{background:none;border:1px solid #a6ffed88;box-shadow:0 0 10px #50d7ff70,inset 0 0 10px #50d7ff5e;transform:translate(-50%,-50%) rotate(calc(var(--n)*5deg)) rotateY(62deg) translateZ(8cqw)}
.graphic .object i{border-radius:6%;background:linear-gradient(35deg,#261318,#8c1813 24%,#ffb25d 72%,#ee291a);transform:translate(-50%,-50%) rotate(calc(var(--n)*6deg)) translateX(10cqw) scale(calc(1 - var(--n)*.024))}
.phone .object i{left:50%;top:40%;width:82%}
.phone strong{margin-top:80%;font-size:26cqw}
.phone.graphic strong{font-size:19cqw}
.phone .object{transform:scale(.88)}
.phone .mini{margin-top:3%}
.phone .mast,.phone .mini{font-size:4cqw}
.phone .mini span{display:none}
@media(prefers-reduced-motion:no-preference){
 .window{transition:width .5s,aspect-ratio .5s,transform .52s cubic-bezier(.15,.55,.3,1)}
 .page{animation:expose .45s ease-out}
 @keyframes expose{from{opacity:.3;translate:0 4%}}
}
@media(max-width:980px){
 .directions{grid-template-columns:100%;gap:24px;padding:36px 6vw 48px}
 .copy{padding-right:0;gap:14px}
 .options{gap:14px;font-size:11px}
 .copy p{min-height:3em;max-width:52ch}
 .bench{aspect-ratio:1.32}
 .phone{width:30%}
 .comparing .phone{width:42%}
}
@media(max-width:560px){
 .directions{padding-inline:20px}
 .previews.comparing{gap:8px}
 .comparing .bench{aspect-ratio:1.04}
 .comparing .window:not(.phone){width:98%;border-radius:8px;box-shadow:-2px 3px 0 #465865,-4px 12px 24px #020508a6}
 .preview figcaption{font-size:10px}
 .preview figcaption small{display:none}
 .studio-tools{align-items:flex-start;flex-direction:column;gap:4px}
}
</style>
