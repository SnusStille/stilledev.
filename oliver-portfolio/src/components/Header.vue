<script setup lang="ts">

import { computed, nextTick, ref, watch } from "vue";
import { t } from "../i18n/utils/translate";
import { useHeaderTheme } from "../composables/useHeaderTheme";

import { projectId } from "../composables/useRouteObserver";
import ButtonRound from "./ButtonRound.vue";
import ArrowRight from "./icons/ArrowRight.vue";
import { useRouter } from "../composables/useRouter";
import { soundsEnabled, toggleSounds } from "../features/sounds/composables/useHowler";
import { lenis } from "../composables/useScroll";
import { isTransitioning } from "../composables/useProjectTransition";

const studioIcon = "/assets/meta/stilledev-icon.svg";
const router = useRouter();

const scrolledPastHeroVisible = ref(false);
const { isDarkTheme } = useHeaderTheme({
  onUpdate: (element, boundingClientRect, hasScrolledIntoView) => {
    if (!element || !boundingClientRect) {
      scrolledPastHeroVisible.value = false;
      return;
    }

    if (hasScrolledIntoView) {
      scrolledPastHeroVisible.value = true;
    } else {
      scrolledPastHeroVisible.value = false;
    }
  },
});

const handleBackClick = () => {
  // Never depend on browser history: the project may have been opened directly.
  // The route observer applies pushState on the next microtask; scrolling before
  // that update can target the fixed project overlay instead of Work.
  if (projectId.value === null) return;
  router.push("/oliver-stille");
};

watch([projectId, isTransitioning], async ([nextProjectId, moving]) => {
  if (nextProjectId !== null || moving) return;
  await nextTick();
  window.requestAnimationFrame(() => lenis.value?.scrollTo(0, { immediate: true }));
});

const classNames = computed(() => {
  return {
    header: true,
    "header-dark": isDarkTheme.value,
    "header-scrolled": scrolledPastHeroVisible.value,
    [`project-${projectId.value}`]: projectId.value !== null,
  };
});

</script>

<template>
  <header :class="classNames">
    <div class="header-left">
      <div class="studio-mark labs-mark">
        <a href="/" class="studio-home" aria-label="Stilledev home"><img :src="studioIcon" width="32" height="32" alt=""></a>
        <button id="studio-switch" type="button" aria-label="Labs · Explore Stilledev projects" aria-expanded="false" aria-controls="studio-links">
          Labs <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>
        </button>
        <nav id="studio-links" aria-label="Stilledev projects" data-lenis-prevent hidden>
          <a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v10H3zM9 21v-7h6v7"/></svg>Home</a>
          <a href="/oliver-stille" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Labs</a>
          <hr>
          <a data-project="01" href="/ecosystem/?mode=chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 8C8-1 0 8 7 13s13 5 13 0-5-7-10-4-7 10-2 11 8-4 8-10-6-10-9-5-1 11 6 14"/></svg>BudAI</a>
          <a data-project="02" href="/ecosystem/?mode=custom"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/></svg>Custom Development</a>
          <a data-project="03" href="/ecosystem/?mode=quick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2 4 14h7l-1 8 10-12h-7z"/></svg>Quick Fixes</a>
          <a data-project="04" href="/oliver-stille/project/launch-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>Launch Check</a>
          <a data-project="05" href="/oliver-stille/project/stillemaklarna">StilleMäklarna</a>
          <hr>
          <button type="button" data-portfolio-sound @click="toggleSounds" aria-label="Toggle music" title="THANK GOD · Travis Scott" :aria-pressed="soundsEnabled"><span data-sound-wave aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>Music<span class="music-state" aria-hidden="true"></span></button>
          <a href="/?contact=1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM3 5l9 8 9-8"/></svg>Contact</a>
        </nav>
      </div>
      <ButtonRound
        v-if="projectId !== null"
        variant="accent"
        @click="handleBackClick"
        :aria-label="t('back-to-home')"
        :class="{ 'header-back': true, 'header-back-isProjectPage': projectId !== null }"
        data-sound="click"
        data-hoversound="hover"
      >
        <ArrowRight class="header-back-icon" />
      </ButtonRound>
    </div>
  </header>
</template>

<style scoped lang="scss">
.header {
  position: fixed;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  left: 50%;
  transform: translateX(-50%);
  width: var(--breakpoint-xxxl);
  padding: 0 var(--space-outer);
  max-width: 100%;
  z-index: var(--z-index-header);
  height: var(--height-header);
  pointer-events: none;

  --scrolled: 0;

  &-scrolled {
    --scrolled: 1;
  }

  &-back {
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.2s ease-in-out;
    transition-delay: 0.1s;
    pointer-events: auto;

    &-icon {
      width: 100%;
      transform: rotate(180deg);
    }

    &-isProjectPage {
      pointer-events: auto;
      opacity: 1;
    }
  }

  &-left {
    display:flex;
    align-items:center;
    gap:10px;
    position: absolute;
    left: var(--space-outer);
    top: 50%;
    transform: translateY(-50%);
  }


  &-dark {
    color: var(--color-white-400);
    --icon-color: var(--color-white-400);
  }


  &-logo {
    cursor: pointer;
    display: flex;
    gap: var(--space-xs);
    transition: color 0.2s ease-in-out;
    opacity: var(--scrolled);
    pointer-events: none;

    &-clickable {
      pointer-events: all;
    }

    @include mixins.mq("md") {
      gap: var(--space-sm);
    }

    &-isProjectPage {
      transition: opacity 0.2s ease-in-out;
      pointer-events: none;
      opacity: 0;
    }

    &-image {
      width: 36px;

      @include mixins.mq("md") {
        width: 40px;
      }
    }

    &-text {
      font-weight: var(--font-weight-bold);
      font-size: 18px;

      @include mixins.mq("md") {
        font-size: 20px;
      }
    }
  }
}
</style>
