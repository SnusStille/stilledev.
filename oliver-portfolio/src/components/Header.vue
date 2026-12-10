<script setup lang="ts">
import Logo from "./Logo.vue";
import { computed, ref } from "vue";
import { t } from "../i18n/utils/translate";
import { useHeaderTheme } from "../composables/useHeaderTheme";
import { lenis } from "../composables/useScroll";
import { projectId } from "../composables/useRouteObserver";
import ButtonRound from "./ButtonRound.vue";
import ArrowRight from "./icons/ArrowRight.vue";
import { useRouter } from "../composables/useRouter";
import { useFirstRoute } from "../composables/useFirstRoute";
import { howlerUnlocked, soundsEnabled, toggleSounds } from "../features/sounds/composables/useHowler";

const sceneWave = "/assets/images/ui/scene-wave.svg";
const router = useRouter();
const { isFirstRoute } = useFirstRoute();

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
  // If it's the first route the user visited, navigate to home
  // Otherwise, go back in browser history
  if (isFirstRoute.value) {
    router.push("/oliver-stille");
  } else {
    router.back();
  }
};

const handleLogoClick = () => {
  if (!lenis.value) return;
  lenis.value.scrollTo(0);
};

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
      <ButtonRound
        v-if="projectId !== null"
        variant="accent"
        @click="handleBackClick"
        :aria-label="t('back-to-home')"
        :class="{ 'header-back': true, 'header-back-isProjectPage': projectId !== null }"
        data-cursor="circle-white"
        data-sound="click"
        data-hoversound="hover"
      >
        <ArrowRight class="header-back-icon" />
      </ButtonRound>
    </div>
    <div
      :class="{
        'header-logo': true,
        'header-logo-isProjectPage': projectId !== null,
        'header-logo-clickable': scrolledPastHeroVisible,
        'children-unclickable': true,
      }"
      @click="handleLogoClick"
      data-sound="click"
      data-hoversound="hover"
      data-cursor="circle-white"
    >
      <Logo class="header-logo-image" />
    </div>
    <div class="header-right">
      <nav class="header-scene-nav" aria-label="Stilledev navigation">
        <a href="/work">Work</a>
        <button
          type="button"
          data-portfolio-sound
          aria-label="Toggle audio"
          :aria-pressed="soundsEnabled && howlerUnlocked"
          @click="toggleSounds"
        >
          <img :src="sceneWave" alt="" width="44" height="17" />
        </button>
        <a href="/?contact=1">Contact</a>
      </nav>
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
    position: absolute;
    left: var(--space-outer);
    top: 50%;
    transform: translateY(-50%);
  }


  &-right {
    position: absolute;
    right: var(--space-outer);
    top: 50%;
    transform: translateY(-50%);
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }

  &-scene-nav {
    display: flex;
    align-items: center;
    gap: clamp(4px, 1vw, 10px);
    padding: 3px 6px;
    border: 1px solid var(--color-beige-700);
    border-radius: 100px;
    background: var(--color-beige-500);
    color: var(--color-text-400);

    :is(a, button) {
      display: grid;
      place-items: center;
      min-height: 38px;
      padding: 0 clamp(6px, .7vw, 12px);
      border: 0;
      border-radius: 100px;
      color: inherit;
      background: none;
      font: 700 var(--font-size-sm)/1 Urbanist, sans-serif;
      letter-spacing: .02em;
      text-transform: uppercase;
      text-decoration: none;
      cursor: pointer;
    }

    :is(a, button):hover { background: var(--color-beige-700); }
    :focus-visible { outline: 2px solid var(--color-orange-400); outline-offset: 2px; }

    button {
      min-width: 44px;
      padding-inline: 5px;
    }

    img {
      width: clamp(32px, 3.8vw, 44px);
      height: 17px;
      transform: scaleY(.22);
      opacity: .68;
      transition: transform .22s ease, opacity .22s ease;
    }

    button:hover img,
    button[aria-pressed="true"] img { transform: none; opacity: 1; }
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
      font-weight: 900;
      font-size: 18px;

      @include mixins.mq("md") {
        font-size: 20px;
      }
    }
  }
}
</style>
