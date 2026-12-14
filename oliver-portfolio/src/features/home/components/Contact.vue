<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { transitions } from "../../../animations";
import { t } from "../../../i18n/utils/translate";
import Social from "../../../components/Social.vue";

const contactElement = ref<HTMLElement | null>(null);

onMounted(() => {
  if (contactElement.value) {
    transitions.contact.setup(contactElement.value);
  }
});

onUnmounted(() => {
  transitions.contact.destroy();
});
</script>

<template>
  <div class="contact grid" ref="contactElement">
    <div class="contact-content">
      <h2 class="contact-title" v-html="t('lets-work-together')"></h2>
      <Social variant="background" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.contact {
  width: 100%;
  max-width: calc(var(--svw) * 100);
  overflow: hidden;
  min-height: calc(var(--lvh) * 100);
  padding: var(--space-outer);
  // Leave the links below the fixed navigation even at the last scroll pixel.
  padding-top: max(var(--space-lg), 105px);

  @include mixins.mq("md") {
    padding-top: max(115px, var(--space-xxl));
  }

  &-content {
    position: relative;
    padding-top: var(--space-md);
    grid-column: 1 / 13;
    display: flex;
    flex-direction: column;
    gap: var(--space-md);

    @include mixins.mq("sm") {
      grid-column: 1 / 8;
    }

    @include mixins.mq("md") {
      gap: clamp(18px, 4vh, var(--space-xl));
      grid-column: 1 / 6;
      padding-top: max(var(--space-lg), 105px);
    }

    @include mixins.mq("lg") {
      grid-column: 2 / 6;
    }
  }

  @media (max-width: 700px) and (orientation: portrait) {
    padding-top: 206px;

    &-content {
      grid-column: 1 / -1;
      align-items: center;
      padding-top: 0;
      gap: 12px;
      text-align: center;
    }

    .contact-title {
      font-size: clamp(20px, 6vw, 28px);
      letter-spacing: -.02em;

      :deep(br) { display: none; }
    }
  }

  &-title {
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
}
</style>
