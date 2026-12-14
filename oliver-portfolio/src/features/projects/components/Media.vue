<script setup lang="ts">
import { ref, watchEffect } from "vue";
import gsap from "gsap";
import Notch from "../../../components/Notch.vue";

const wrapperRef = ref<HTMLDivElement | null>(null);
const mediaRef = ref<HTMLVideoElement | HTMLImageElement | null>(null);
const mediaContentRef = ref<HTMLDivElement | null>(null);

export interface Props {
  type: "image" | "video";
  src: string;
  alt?: string;
  caption?: string;
  controls?: boolean;
  portrait?: boolean;
  poster?: string;
  index: number;
}

const props = defineProps<Props>();

watchEffect(async (onInvalidate) => {
  if (!wrapperRef.value) {
    return;
  }

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: wrapperRef.value,
      start: "top bottom",
      end: "bottom bottom",
      toggleActions: "play none none reset",
    },
  });
  tl.fromTo(mediaContentRef.value, { scale: 0.8 }, { scale: 1, duration: 0.4, ease: "power1.out" }, 0);
  if (!props.controls) {
    tl.fromTo(mediaRef.value, { scale: 1.2 }, { scale: 1, duration: 0.4, ease: "power1.out" }, 0);
  }

  onInvalidate(() => {
    tl.kill();
    gsap.set(mediaContentRef.value, { scale: 1 });
    gsap.set(mediaRef.value, { scale: 1 });
  });
});
</script>

<template>
  <div class="project-media" :class="{ 'project-media-portrait': props.portrait }" ref="wrapperRef">
    <div class="project-media-content" ref="mediaContentRef">
      <img
        v-if="props.type === 'image'"
        :src="props.src"
        :alt="props.alt"
        loading="lazy"
        fetchpriority="high"
        class="project-media-image"
        ref="mediaRef"
      />
      <video
        v-else
        :src="props.src"
        :aria-label="props.alt"
        :poster="props.poster"
        :controls="props.controls"
        :autoplay="!props.controls"
        :muted="!props.controls"
        :loop="!props.controls"
        playsinline
        :preload="props.controls ? 'none' : 'metadata'"
        class="project-media-video"
        ref="mediaRef"
      />
    </div>
    <div class="project-media-caption" v-if="props.caption">
      <Notch class="project-media-caption-notch project-media-caption-notch-left" />
      <Notch class="project-media-caption-notch project-media-caption-notch-top" />
      <p class="project-media-caption-copy">{{ props.caption }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-media {
  width: 100%;
  height: 100%;
  grid-column: 1 / 13;
  max-width: 900px;
  justify-self: center;
  position: relative;
  aspect-ratio: 16 / 9;

  @include mixins.mq("md") {
    grid-column: 2 / 12;
  }

  @include mixins.mq("lg") {
    grid-column: 3 / 11;
  }

  &-portrait {
    max-width: min(390px, 42svh);
    height: auto;
    aspect-ratio: auto;

    .project-media-content {
      aspect-ratio: 9 / 16;
      height: auto;
      border: 1px solid var(--color-grayscale-500);
      box-shadow: 0 16px 40px rgb(0 0 0 / 28%);
    }

    .project-media-video {
      display: block;
      object-fit: contain;
    }

    .project-media-caption {
      position: static;
      margin-top: var(--space-md);
      padding: 0;
      color: var(--color-text-300);
      text-align: center;
    }

    .project-media-caption-copy {
      font-weight: var(--font-weight-regular);
    }

    .project-media-caption-notch {
      display: none;
    }
  }

  &-caption {
    position: absolute;
    bottom: -1px;
    right: -1px;
    background-color: var(--color-background-400);
    padding: var(--space-xxs) var(--space-sm);
    border-radius: var(--radius-md) 0 0 0;

    @include mixins.mq("md") {
      padding: var(--space-xxs) var(--space-sm);
    }

    @include mixins.mq("lg") {
      padding: var(--space-xs) var(--space-md);
      border-radius: var(--radius-lg) 0 0 0;
    }

    &-notch {
      position: absolute;
      color: var(--color-background-400);
      --icon-color: var(--color-background-400);
      width: var(--radius-md);

      @include mixins.mq("md") {
        width: var(--radius-lg);
      }

      &-left {
        left: 0;
        bottom: 0;
        transform: translate(-100%, 0) scale(-1) rotate(90deg);
      }

      &-top {
        top: 0;
        right: 0;
        transform: translate(0, -100%) scale(-1) rotate(90deg);
      }
    }

    &-copy {
      font-size: var(--font-size-sm);
      font-weight: 700;

      @include mixins.mq("md") {
        font-size: var(--font-size-md);
      }
    }
  }

  &-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &-video {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &-content {
    overflow: hidden;
    border-radius: var(--radius-lg);
    background-color: var(--color-background-300);
    width: 100%;
    height: 100%;
  }
}
</style>
