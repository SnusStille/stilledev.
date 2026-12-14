<script setup lang="ts">
import { launchLetter } from "../../../three/objects/post";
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
      <a class="contact-mail" @focus="launchLetter" @pointerenter="launchLetter" href="mailto:info@stilledev.se">info@stilledev.se
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 20 20 4M5 4h15v15"/></svg>
      </a>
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
  padding-top: 5svh;

  @include mixins.mq("md") {
    padding-top: max(100px, 16svh);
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
      padding-top: 5svh;
    }

    @include mixins.mq("lg") {
      grid-column: 2 / 6;
    }
  }

  @media (max-width: 700px) and (orientation: portrait) {
    padding-top: max(86px,11svh);

    &-content {
      grid-column: 1 / -1;
      align-items: center;
      padding-top: 0;
      gap: 9px;
      text-align: center;
    }

    .contact-title {
      font-size: clamp(20px, 6vw, 28px);
      letter-spacing: -.02em;

      :deep(br) { display: none; }
    }
  }

  &-mail {
    display:inline-flex; align-items:center; gap: .55em; width:fit-content;
    color: #ceffef; font-size:clamp(21px,2.4vw,48px); font-weight:700;
    letter-spacing:-.03em; border-bottom:1px solid #aafae180; padding: 6px 0 10px;
    pointer-events:auto; text-decoration:none; text-shadow:0 2px 12px #04142270;
    svg { transition:transform .35s ease; }
    &:hover svg, &:focus-visible svg {transform:translate(3px,-3px)}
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
@media (orientation:landscape) and (max-height:680px) {
  .contact {padding-top: max(80px,18svh)}
  .contact-content {grid-column:2 / 7;padding-top:0;gap:14px}
  .contact-title {font-size:clamp(24px,6.9vh,51px);line-height:1.04}
  .contact-mail {font-size:clamp(16px,2.4vw,25px)}
}
@media (max-width:700px) and (orientation:portrait) {
  .contact-title {font-size:clamp(15px,4.2vw,22px);color:#c6e4e6}
  .contact-mail {font-size:clamp(19px,6.2vw,32px);padding:3px 0 7px}
}
@media (orientation:portrait) and (max-height:716px) {
  .contact .contact-title {display:none}
  .contact-content {gap:6px}
}
</style>
