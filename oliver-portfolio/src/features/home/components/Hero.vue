<script setup lang="ts">
import { ref, watch } from "vue";
import { patterns } from "../../../three/objects/room/tide";
import { terminal, pattern, art, openScreen, editorOpen, paused, offset, saveTide, code } from "../../../three/objects/room/terminal";
const viewer = ref<HTMLDialogElement>();
watch([offset, pattern, art], () => { if(editorOpen.value) terminal.paint(); }, {flush:"post"});
watch(editorOpen, open => {
  if(open) {
    viewer.value?.showModal();
    terminal.paint();
  } else viewer.value?.close();
}, {flush:"post"});
import { t } from "../../../i18n/utils/translate";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const aurora = ref(false);
const badge = "/assets/meta/stilledev.svg?v=8";
// Trace stars along the centre of the same two arcs as the silver casting.
const stars = [1,-1].flatMap(sign => Array.from({length:7},(_,i) => {
  const cap = Math.atan(.56);
  const a = cap+(1.5*Math.PI-cap)*i/7;
  const r = sign*.122*120/.349*120/256;
  return [80+r*Math.cos(a)/.76, 60-r*(1+Math.sin(a))];
}));
const arc = stars.map(point => point.join(",")).join(" ");
</script>

<template>
  <div class="hero" :class="{ 'has-aurora': aurora }">
    <div class="hero-sky" aria-hidden="true"></div>
    <svg v-if="aurora" class="hero-chart" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      <g fill="#bef6ff" class="hero-field">
        <circle cx="7" cy="74" r=".7"/><circle cx="140" cy="66" r=".75"/>
        <circle cx="14" cy="24" r="1"/><circle cx="120" cy="10" r=".75"/>
        <circle cx="21" cy="107" r=".7"/><circle cx="133" cy="98" r=".6"/>
        <circle cx="39" cy="62" r=".75"/><circle cx="150" cy="35" r=".8"/>
      </g>
      <image :href="badge" x="20" y="0" height="120" width="120" class="chart-badge" />
      <polyline :points="arc" fill="none" stroke="#92ffdd" stroke-width=".8" pathLength="1" />
      <g v-for="([x,y], i) in stars" :key="i" :style="{ animationDelay: (i * 110) + 'ms' }" class="hero-star">
        <circle :cx="x" :cy="y" r="1.5" fill="#ffffff"/>
        <path v-if="i % 5 === 0" :transform="`translate(${x} ${y})`" fill="#cafff1"
          d="M0 -7L1 -1L5 0L1 1L0 7L-1 1L-5 0L-1 -1Z"/>
      </g>
    </svg>
    <div class="hero-content grid">
      <div class="hero-content-inner" id="hero-content-inner">
        <div class="hero-content-copys">
          <button type="button" class="hero-origin" :aria-pressed="aurora" title="Gothenburg · Northern lights" aria-label="Toggle northern lights and constellation over Gothenburg" @click="aurora = !aurora">
            <svg aria-hidden="true" width="32" height="32" viewBox="0 0 64 64" fill="currentColor">
              <circle cx="32" cy="32" r="27" stroke="currentColor" fill="none" stroke-dasharray="1 3" />
              <path d="M32 2L36 23L48 16L41 28L62 32L41 36L48 48L36 41L32 62L28 41L16 48L23 36L2 32L23 28L16 16L28 23Z"/>
              <path fill="#317798" d="M32 2V32L36 23ZM62 32H32L41 36ZM32 62V32L28 41ZM2 32H32L23 28Z"/>
            </svg>Gothenburg &nbsp; / &nbsp; Sweden
          </button>
          <h1 class="hero-title">Stilledev<span class="hero-title-dot">.</span></h1>
          <span class="hero-edition">{{ t("job-title") }}　/　57°42′ N</span>
          <div class="screen-access">
            <button type="button" @click="openScreen(true)" aria-haspopup="dialog">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <ellipse v-for="i in 3" :key="i" cx="12" cy="12" rx="11" ry="5" :transform="`rotate(${i * 60} 12 12)`" />
              </svg>
              Shape Tide
            </button>
            <button type="button" @click="openScreen(false)" aria-haspopup="dialog">View code</button>
          </div>
        </div>
      </div>
    </div>
  <Teleport to="body">
    <dialog ref="viewer" class="screen-view" aria-label="Live studio screens" data-lenis-prevent
      @wheel.stop @touchmove.stop @click.stop @click.self="viewer?.close()" @close="editorOpen = paused = false">
      <header>Stilledev　 /　 {{ art ? pattern : "Stille.ts" }}
        <button type="button" @click="art = !art">{{ art ? 'Code' : 'Art' }}</button>
        <button v-if="!reduced" type="button" @click="paused = !paused">{{ paused ? 'Play' : 'Pause' }}</button>
        <button type="button" autofocus @click="viewer?.close()">Close ×</button>
      </header>
      <section :class="{art}">
        <canvas id="tide-output" width="540" height="360" aria-label="Live geometric drawing" />
        <pre v-show="!art" aria-hidden="true"></pre>
        <span v-show="!art" class="source-copy">{{ code }}</span>
      </section>
      <footer v-if="art">
        <div class="pattern-switch" role="group" aria-label="Shape">
          <button v-for="shape in patterns" :key="shape" type="button" :aria-pressed="pattern===shape"
            @click="pattern=shape">{{ shape }}</button>
        </div>
        <label>Phase <input v-model.number="offset" type="range" min="0" max="6.28" step=".01"></label>
        <button class="save-art" type="button" @click="saveTide">Save SVG</button>
        <p>Close and scroll to see your shape on the 3D projector.</p>
      </footer>
    </dialog>
  </Teleport>
  </div>
</template>

<style scoped lang="scss">
.screen-access {
  display:flex;align-items:center;gap:12px;pointer-events:auto;
  button {
    display:inline-flex;align-items:center;gap:8px;cursor:pointer;border:0;
    min-height:40px;padding:8px 10px;color:#d9faff;text-transform:uppercase;
    letter-spacing:.08em;font:11px var(--font-studio);background:#05121ea1;border-radius:26px;
  }
  button:first-child {padding:8px 16px;border:1px solid #a7f6de7d;background:#062238cd}
  button:hover,button:focus-visible {background:#9df8e3;color:#092636}
  @media(max-width:500px){gap:6px;button {font-size:10px;min-height:36px}}
}
.screen-view {
  position:fixed; margin:auto; inset:0; color:#acf5e6; border:1px solid #6abda56b; border-radius:17px;
  max-height:88dvh; width:min(94vw,1020px); padding:0; background:#071421; pointer-events:auto;
  font:13px var(--font-studio); box-shadow:0 24px 120px #000b; overflow:auto;
  &::backdrop {background:#020811e8}
  header {padding:8px 18px;display:flex;align-items:center;text-transform:uppercase;border-bottom:1px solid #a2edfd2b}
  button {color:inherit;background:none;border:0;cursor:pointer;font:inherit;text-transform:inherit;padding:12px}
  button:first-of-type {margin-left:auto}
  section.art {display:block;max-width:640px;margin:auto}
  section {display:grid;grid-template-columns:1fr 1fr;align-items:center}
  footer, label {display:flex;align-items:center;gap:12px;text-transform:uppercase}
  footer {
    flex-wrap:wrap;justify-content:center;border-top:1px solid #a2edfd2b;padding:15px;
    p {flex-basis:100%;margin:0;text-align:center;color:#abc2d7;font:11px/1.5 var(--font-studio)}
  }
  .pattern-switch {display:flex;gap:3px;button {border-radius:30px}}
  [aria-pressed=true], .save-art {color:#05212d;background:#a0f4e3;border-radius:30px}
  input {accent-color:#79f6dc;width:min(28vw,210px);cursor:ew-resize}
  button:focus-visible,input:focus-visible {outline:1px solid #acffed;outline-offset:1px}
  canvas {width:100%;height:auto;position:static;pointer-events:none}
  pre {margin:0;color:#e3f5ff;min-height:14em;font:clamp(11px,1.46vw,16px)/2 var(--mono,ui-monospace),monospace;text-transform:none;white-space:pre;letter-spacing:0;}
  pre::after {content:"";display:inline-block;width:2px;height:1em;background:#6afad4;}
  .source-copy {position:absolute;width:1px;height:1px;overflow:hidden}
  @media(max-width:740px) {
    section {grid-template-columns:1fr}
    pre {font-size:clamp(9px,2.96vw,15px);padding:4vw}
    header {padding:6px 10px;font-size:10px;button {padding:12px 6px}}
  }
}
:global(body:has(.screen-view[open])) {overflow:hidden}
</style>
<style scoped lang="scss">
.hero-content-copys { text-shadow:0 2px 6px #031826ad,0 4px 24px #061828b0; }
.hero {
  &-edition { font: var(--font-weight-regular) clamp(10px,1vw,13px) var(--font-studio); text-transform: uppercase; letter-spacing: .19em; color: #b7ddd9; }
  max-height: calc(var(--lvh) * 100);
  height: calc(var(--lvh) * 100);
  width: 100%;
  display: flex;
  position: relative;
  overflow: hidden;

  &-content {
    align-items: center;
    justify-content: center;
    height: 46%;

    @include mixins.landscape {
      height: 100%;

      @include mixins.mq("md") {
        padding-bottom: 30%;
      }

      @include mixins.mq("lg") {
        padding-bottom: 5%;
      }
    }

    &-inner {
      transform-origin: center center;
      grid-column: 1 / 13;
      gap: var(--space-xxl);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: fit-content;
      position: relative;
      left: 50%;
      transform: translateX(-50%);

      @include mixins.landscape {
        left: 0;
        transform: translateX(0);
        grid-column: 2 / 13;
        width: fit-content;
      }
    }

    &-copys {
      display: flex;
      flex-direction: column;
      gap: var(--space-sm);

      @include mixins.mq("md") {
        gap: var(--space-md);
      }
    }

    &-button {
      width: fit-content;
    }
  }

  &-sky {
    position: absolute;
    inset: -20% -15% 28%;
    pointer-events: none;
    opacity: 0;
    filter: blur(26px);
    background:
      radial-gradient(ellipse 52% 38% at 45% 28%, transparent 45%, #43ffb754 61%, #28bfff33 73%, transparent 90%),
      radial-gradient(ellipse 45% 62% at 80% 10%, transparent 54%, #677aff59 72%, transparent 86%);
    transition: opacity .65s;
  }
  &.has-aurora &-sky {
    opacity: 1;
    @media (prefers-reduced-motion: no-preference) {
      animation: northern-lights 8s ease-in-out infinite alternate;
    }
  }
  @keyframes northern-lights {
    from { transform: translate(-5%, -4%) rotate(-12deg); }
    to { transform: translate(6%, 12%) rotate(9deg) scale(1.15); }
  }
  &-origin {
    display: flex;
    align-items: center;
    width: fit-content;
    min-height: 44px;
    background: none;
    border: 0;
    padding: 0;
    pointer-events: auto;
    cursor: pointer;
    gap: 12px;
    color: #b7cdd5;
    font: var(--font-weight-regular) clamp(10px, 0.8vw, 13px)/1.4 var(--font-studio);
    letter-spacing: .16em;
    text-transform: uppercase;
    svg { color: #a5eaff; transition: transform .75s, color .45s; }
    &:hover, &[aria-pressed="true"] { color: #afffe5; }
    &[aria-pressed="true"] svg { color: #fff3bd; }
    &:focus-visible { outline: 1px solid currentColor; outline-offset: 4px; }
    @media (prefers-reduced-motion: no-preference) {
      &[aria-pressed="true"] svg { transform: rotate(90deg); }
    }
  }
  &-chart {
    position: absolute;
    top: 33%;
    left: 50%;
    transform: translateX(-50%);
    width: min(28vw, 12vh);
    pointer-events: none;
    filter: drop-shadow(0 0 4px #68ffe3);
    .chart-badge { opacity:.62; }
    polyline { opacity: .7; }
    @include mixins.landscape {
      top: 12%;
      left: 27%;
      width: min(19vw, 24vh);
    }
    @media (prefers-reduced-motion: no-preference) {
      .chart-badge { animation: reveal-mark .9s 1.24s ease-out backwards; }
      polyline { stroke-dasharray: 1; animation: trace-stars 1.48s linear both; }
      .hero-star { animation: rise-star .75s ease-out both; }
      .hero-field { animation: rise-star 1.7s ease-out both; }
    }
  }
  @keyframes reveal-mark { from {opacity:0} }
  @keyframes trace-stars {
    from { stroke-dashoffset: 1; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes rise-star {
    from { opacity: 0; }
    55% { opacity: 1; }
    to { opacity: .82; }
  }

  &-title {
    font-weight: var(--font-weight-bold);
    letter-spacing: -0.035em;
    font-size: var(--font-size-title-lg);

    &-dot {
      color: var(--color-cyan-400);
      margin-left: 0.06em;
    }

    @include mixins.landscape {
      font-size: var(--font-size-title-lg);
    }

    @include mixins.landscape-large {
      @include mixins.mq("sm") {
        font-size: var(--font-size-title-xl);
      }

      @include mixins.mq("xl") {
        font-size: var(--font-size-title-xxl);
      }
    }
  }
}
@media (min-width:701px) and (orientation:landscape) {
  .hero-title {font-size:min(6.75vw,13.2vh)}
}
</style>
