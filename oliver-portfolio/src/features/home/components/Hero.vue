<script setup lang="ts">
import Banner from "../../../components/Banner.vue";
import { preloaderVisible } from "../../../composables/usePreloader";
import { lenis } from "../../../composables/useScroll";
import { t } from "../../../i18n/utils/translate";

function exploreProjects(event: MouseEvent) {
  const heading = document.getElementById("selected-projects-title");
  if (!lenis.value || !heading || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  lenis.value.scrollTo(heading, {
    offset: -96,
    immediate: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onComplete: () => heading.focus({ preventScroll: true }),
  });
}
</script>

<template>
  <div class="hero">
    <div class="hero-content grid">
      <div class="hero-content-inner" id="hero-content-inner">
        <div class="hero-content-copys">
          <h1 class="hero-title">Labs<span class="hero-title-dot">.</span></h1>
          <Banner class="hero-banner" :copy="t('job-title')" v-if="!preloaderVisible" animated />
        </div>
      </div>
    </div>
    <a v-if="!preloaderVisible" class="hero-projects" href="#selected-projects-title" @click="exploreProjects">
      <span class="hero-projects-signal" aria-hidden="true"></span>
      <span class="hero-projects-label">{{ t("explore-projects") }}</span>
      <span class="hero-projects-arrow" aria-hidden="true">↓</span>
    </a>
  </div>
</template>

<style scoped lang="scss">
.hero {
  max-height: calc(var(--lvh) * 100);
  height: calc(var(--lvh) * 100);
  width: 100%;
  display: flex;
  position: relative;
  overflow: hidden;

  &-projects {
    position: absolute;
    left: var(--space-outer);
    bottom: max(64px, calc(env(safe-area-inset-bottom) + 52px));
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 42px;
    padding: 0 16px 0 12px;
    border: 1px solid rgba(167, 224, 217, 0.5);
    background:
      linear-gradient(90deg, rgba(6, 34, 45, 0.88), rgba(6, 34, 45, 0.55)),
      radial-gradient(120% 160% at 0% 50%, rgba(52, 208, 224, 0.18), transparent 60%);
    color: var(--color-text-100);
    font-family: "ProFontWindows", var(--font-family-mono, monospace);
    font-size: var(--font-size-xs);
    letter-spacing: 0.14em;
    text-decoration: none;
    text-transform: uppercase;
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12), 0 8px 30px rgba(0, 0, 0, 0.22);
    transition: border-color 0.25s ease, background-color 0.25s ease, transform 0.25s ease;

    /* Corner ticks keep the control in the same visual language as the
       hologram labels and the Projects cards. */
    &::before,
    &::after {
      content: "";
      position: absolute;
      width: 9px;
      height: 9px;
      border-color: var(--color-cyan-400);
      border-style: solid;
      opacity: 0.8;
      pointer-events: none;
    }

    &::before {
      left: -1px;
      top: -1px;
      border-width: 1px 0 0 1px;
    }

    &::after {
      right: -1px;
      bottom: -1px;
      border-width: 0 1px 1px 0;
    }

    &-signal {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--color-cyan-400);
      box-shadow: 0 0 0 4px rgba(52, 208, 224, 0.12);
      animation: hero-projects-signal 2.4s ease-out infinite;
    }

    &-arrow {
      color: var(--color-cyan-300, #a7e0d9);
      transition: transform 0.25s ease;
    }

    &:is(:hover, :focus-visible) {
      border-color: var(--color-cyan-400);
      background-color: rgba(52, 208, 224, 0.08);
      outline: none;
    }

    &:is(:hover, :focus-visible) &-arrow {
      transform: translateY(3px);
    }

    &:focus-visible {
      outline: 1px solid var(--color-cyan-400);
      outline-offset: 4px;
    }

    /* On a phone the scroll hint sits in the centre of the same bottom band.
       Lift the control clear of it rather than letting the two overlap. */
    @include mixins.mq(sm, max) {
      bottom: max(136px, calc(env(safe-area-inset-bottom) + 124px));
    }
  }

  @keyframes hero-projects-signal {
    0%, 100% { opacity: 0.55; transform: scale(0.9); }
    50% { opacity: 1; transform: scale(1); }
  }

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

  &-title {
    font-weight: 900;
    letter-spacing: 0.02em;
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

  &-banner {
    position: absolute;
    bottom: 0;
    right: -16px;
    z-index: 10;
    transform: rotate(-5deg) translate(0, 65%);

    @include mixins.mq("sm") {
      right: -24px;
      transform: rotate(-5deg) translate(0, 70%);
    }

    @include mixins.mq("lg") {
      right: -32px;
      transform: rotate(-5deg) translate(0, 80%);
    }
  }
}
</style>
