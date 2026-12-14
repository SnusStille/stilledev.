<script setup lang="ts">
import { ref } from "vue";
import { t } from "../../../i18n/utils/translate";

const aurora = ref(false);
// A small chart of the studio mark. Draw in order from the northernmost arc.
const stars = [[116,30],[99,16],[77,12],[53,18],[41,33],[46,47],[65,56],
  [90,62],[109,72],[114,86],[104,101],[80,108],[56,104],[38,90]];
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
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@font-face { font-family: nb; src: url("/assets/fonts/NBArchitektStd-Regular-export/NBArchitektStd-Regular.woff2") format("woff2"); font-display: swap; }
.hero {
  &-edition { font: 400 clamp(10px,1vw,13px) "nb",monospace; text-transform: uppercase; letter-spacing: .19em; color: #b7ddd9; }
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
    font: 500 clamp(10px, 0.8vw, 13px)/1.4 monospace;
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
    polyline { opacity: .7; }
    @include mixins.landscape {
      top: 12%;
      left: 27%;
      width: min(19vw, 24vh);
    }
    @media (prefers-reduced-motion: no-preference) {
      polyline { stroke-dasharray: 1; animation: trace-stars 1.48s linear both; }
      .hero-star { animation: rise-star .75s ease-out both; }
      .hero-field { animation: rise-star 1.7s ease-out both; }
    }
  }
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
    font-weight: 900;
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
</style>
