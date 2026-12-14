<script setup lang="ts">
import { ref } from "vue";
import { t } from "../../../i18n/utils/translate";

const aurora = ref(false);
</script>

<template>
  <div class="hero" :class="{ 'has-aurora': aurora }">
    <div class="hero-sky" aria-hidden="true"></div>
    <div class="hero-content grid">
      <div class="hero-content-inner" id="hero-content-inner">
        <div class="hero-content-copys">
          <button type="button" class="hero-origin" :aria-pressed="aurora" title="No. 10 · Northern lights" aria-label="Toggle northern lights over Gothenburg" @click="aurora = !aurora">
            <span aria-hidden="true">10</span>Gothenburg &nbsp; / &nbsp; Sweden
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
    span {
      position: relative;
      display: grid;
      place-items: center;
      width: 32px;
      height: 34px;
      font: italic 800 17px/1 system-ui;
      letter-spacing: -.08em;
      color: #ffdc72;
      isolation: isolate;
      &::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(140deg, #287abb, #0d3763);
        clip-path: polygon(0 10%, 28% 0, 40% 12%, 60% 12%, 72% 0, 100% 10%, 100% 80%, 50% 100%, 0 80%);
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      &[aria-pressed="true"] span::after {
        content: "";
        position: absolute;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: radial-gradient(circle, #152e40 24%, white 29% 56%, #bdd5e0 60%);
        box-shadow: 0 0 12px #fff9;
        animation: volley 1.4s ease-out both;
      }
    }
  }
  @keyframes volley {
    0% { transform: translate(0, 0); opacity: 0; }
    15% { opacity: 1; }
    55% { transform: translate(75px, -60px); opacity: 1; }
    100% { transform: translate(175px, -10px); opacity: 0; }
  }
  &-origin {
    &:hover, &[aria-pressed="true"] { color: #afffe5; }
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
