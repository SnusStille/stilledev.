<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { previews } from "../../../content/projects/previews";
import { locale } from "../../../i18n/store";
import PreviewCard from "../../projects/components/PreviewCard.vue";
import NotchSection from "../../../components/NotchSection.vue";
import Banner from "../../../components/Banner.vue";
import { t } from "../../../i18n/utils/translate";
import { isFeatureEnabled } from "../../../utils/features";

import type { ProjectPreview } from "../../../content/types";

const loadedPreviews = ref<ProjectPreview[] | null>(null);
const portrait = `${import.meta.env.BASE_URL}assets/meta/oliver-stille.jpg`;
const mapsUrl = "https://www.google.com/maps/search/?api=1&query=Gothenburg%2C%20Sweden";

const emit = defineEmits<{
  (e: "loaded", previews: ProjectPreview[]): void;
}>();

const loadPreviews = async () => {
  if (!locale.value) return;
  const func = previews[locale.value as keyof typeof previews];
  if (!func) return;
  const module = await func();
  loadedPreviews.value = module.default;
  emit("loaded", module.default);
};

watch(locale, loadPreviews);

onMounted(loadPreviews);
</script>

<template>
  <div class="projects">
    <NotchSection class="projects-notch-start" />
    <NotchSection class="projects-notch-end" />
    <div class="grid">
      <section class="projects-profile" aria-labelledby="profile-title">
        <div class="projects-portrait">
          <img
          :src="portrait"
          alt="Stilledev"
          width="1170"
          height="2026"
          loading="lazy"
          decoding="async"
        />
          <span class="projects-signature">Oliver Stille</span>
        </div>
        <div class="projects-profile-copy">
          <div class="projects-profile-meta">
            <span class="projects-profile-dot" aria-hidden="true"></span>
            <a
              class="projects-profile-location"
              :href="mapsUrl"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`${t('location-value')} on Google Maps`"
            >
              {{ t("location-value") }}
            </a>
          </div>
          <h2 id="profile-title">Stilledev</h2>
          <p class="projects-profile-role">{{ t("job-title") }}</p>
          <p>{{ t("profile-bio") }}</p>
          <p class="projects-profile-since">{{ t("profile-since") }}</p>
        </div>
      </section>
    </div>
    <div class="grid">
      <div class="projects-title">
        <Banner class="projects-title-banner" :copy="t('selected')" size="sm" animated />
        <h2 id="selected-projects-title" class="projects-title-copy" tabindex="-1">{{ t("projects") }}</h2>
      </div>
    </div>
    <div class="grid">
      <div class="projects-cards">
        <PreviewCard v-for="preview in loadedPreviews" :key="preview.title" :preview="preview" />
        <PreviewCard v-if="isFeatureEnabled('startProject')" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.projects {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  width: 100%;
  gap: var(--space-xl);
  padding-left: var(--space-outer);
  padding-right: var(--space-outer);
  background-color: var(--color-beige-400);
  min-height: calc(var(--lvh) * 100 + var(--radius-xxl));
  padding-top: 96px;
  padding-bottom: 96px;

  @include mixins.mq("md") {
    padding-top: 144px;
    padding-bottom: 144px;
    gap: var(--space-xxl);
  }

  @include mixins.mq("lg") {
    gap: var(--space-xxxl);
  }

  &-portrait {
    position: relative;
    overflow: hidden;
    align-self: stretch;

    &::after {
      content: "";
      position: absolute;
      inset: 45% 0 0;
      background: linear-gradient(transparent, #06141ee0);
      pointer-events: none;
    }
  }

  &-signature {
    position: absolute;
    z-index: 1;
    left: 24px;
    bottom: 22px;
    display: flex;
    align-items: center;
    gap: 12px;
    color: white;
    font: var(--font-weight-regular) 12px/1.3 var(--font-studio);
    letter-spacing: .14em;
    text-transform: uppercase;

    &::before {
      content: "";
      width: 26px;
      height: 1px;
      background: var(--color-cyan-400);
    }
  }

  &-profile {
    grid-column: 1 / -1;
    display: grid;
    overflow: hidden;
    border: 1px solid var(--color-beige-700);
    border-radius: var(--radius-xl);
    background: radial-gradient(ellipse at top right, #163846, transparent 68%), var(--color-beige-500);
    box-shadow: inset 0 1px #ffffff12, 0 24px 70px #0003;

    @include mixins.mq("md") {
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      align-items: center;
    }

    @include mixins.mq("lg") {
      grid-column: 3 / 11;
    }

    img {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      object-position: center 4%;

      @include mixins.mq("md") {
        aspect-ratio: 5 / 6;
        align-self: stretch;
        height: 100%;
        border-right: 1px solid var(--color-beige-700);
      }
    }
  }

  &-profile-copy {
    display: grid;
    gap: var(--space-sm);
    padding: clamp(24px, 4vw, 56px);

    h2 {
      margin: 0;
      font-size: var(--font-size-title-md);
      line-height: var(--line-height-title);
    }

    p {
      max-width: 39ch;
      margin: 0;
      color: var(--color-text-300);
      font-size: var(--font-size-md);
      line-height: var(--line-height-copy);
    }
  }

  &-profile-meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    width: fit-content;
    padding: 5px 12px;
    border: 1px solid var(--color-beige-700);
    border-radius: 999px;
    color: var(--color-text-300);
    font-size: var(--font-size-xs);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &-profile-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--color-cyan-400);
    @media (prefers-reduced-motion: no-preference) {
      animation: projects-profile-pulse 2.8s ease-out infinite;
    }
  }

  &-profile-location {
    color: inherit;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: color 0.25s ease, border-color 0.25s ease;

    &:hover,
    &:focus-visible {
      color: var(--color-text-100);
      border-bottom-color: currentColor;
    }
  }

  &-profile-role {
    margin-top: -4px;
    color: var(--color-text-100);
    font-size: var(--font-size-xs);
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  &-profile-since {
    color: var(--color-text-300);
    font-size: var(--font-size-xs);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &-title {
    position: relative;
    padding-top: var(--space-md);
    grid-column: 1 / 13;

    @include mixins.mq("md") {
      grid-column: 1 / 10;
    }

    @include mixins.mq("lg") {
      grid-column: 3 / 8;
    }

    &-copy {
      font-weight: var(--font-weight-bold);
      letter-spacing: 0.02em;
      font-size: var(--font-size-title-md);

      @include mixins.mq("sm") {
        font-size: var(--font-size-title-lg);
      }

      @include mixins.mq("xl") {
        font-size: var(--font-size-title-xl);
      }
    }

    &-banner {
      position: absolute;
      top: 0;
      left: -8px;
      transform: translate(0, -20%) rotate(-4deg);

      @include mixins.mq("lg") {
        left: -16px;
        transform: translate(0, -20%) rotate(-6deg);
      }
    }
  }

  &-notch {
    &-start {
      position: absolute;
      top: 0;
      left: 0;
      transform: translateY(-100%);
      color: var(--color-beige-400);
      --icon-color: var(--color-beige-400);
    }

    &-end {
      position: absolute;
      bottom: 0;
      left: 0;
      color: var(--color-beige-600);
      --icon-color: var(--color-beige-600);
    }
  }

  &-cards {
    max-width: 100%;
    flex: 1;
    grid-column: 1 / span 12;
    display: grid;
    gap: var(--space-lg);
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));

    @include mixins.mq("md") {
      grid-column: 1 / span 12;
    }

    @include mixins.mq("lg") {
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      grid-column: 3 / span 8;
    }

    @include mixins.mq("xl") {
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
    }
  }
}
@keyframes projects-profile-pulse {
  0% {
    box-shadow: 0 0 0 0 currentColor;
    opacity: 1;
  }
  70% {
    box-shadow: 0 0 0 7px transparent;
    opacity: 0.6;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
    opacity: 1;
  }
}
</style>
