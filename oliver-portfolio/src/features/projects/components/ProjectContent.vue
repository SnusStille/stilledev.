<script setup lang="ts">
import { projectNumber } from "../../../content/projects";
import Layout from "../../../components/Layout.vue";
import HostingLink from "./HostingLink.vue";
import LaunchCheck from "./LaunchCheck.vue";
import StudioHero from "./StudioHero.vue";
import ProjectShare from "./ProjectShare.vue";
import ProjectHero from "./ProjectHero.vue";
import ProjectComponent from "./ProjectComponent.vue";
import Link from "../../../components/Link.vue";
import NextProject from "./NextProject.vue";
import { locale } from "../../../i18n/store";
import { previews } from "../../../content/projects/previews";
import { ref, computed, watch, onMounted } from "vue";
import { t } from "../../../i18n/utils/translate";

import type { ProjectContent, ProjectPreview } from "../../../content/types";

const { content, projectId } = defineProps<{
  content: ProjectContent;
  projectId: string;
}>();

const loadedPreviews = ref<ProjectPreview[] | null>(null);

const loadPreviews = async () => {
  const module = await previews[locale.value as keyof typeof previews]();
  loadedPreviews.value = module.default;
};

const nextProject = computed(() => {
  const previews = loadedPreviews.value;
  if (!previews || previews.length < 2) return null;

  const currentIndex = previews.findIndex((p) => p.slug === projectId);
  if (currentIndex === -1) return null;

  const nextIndex = (currentIndex + 1) % previews.length;

  return previews[nextIndex];
});

function lightCard(event: PointerEvent) {
  if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget as HTMLElement;
  const box = card.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  card.style.setProperty("--rx", (0.5 - y) * 15 + "deg");
  card.style.setProperty("--ry", (x - 0.5) * 18 + "deg");
  card.style.setProperty("--light", x * 100 + "%");
}

watch(locale, loadPreviews);

onMounted(loadPreviews);
</script>

<template>
  <Layout class="project-content">
    <ProjectShare :id="projectId" :title="content.title" />
    <LaunchCheck v-if="projectId === 'launch-check'" />
    <StudioHero v-else-if="projectId === 'custom-websites' || projectId === 'quick-fixes'"
      :key="projectId" :quick="projectId === 'quick-fixes'" :content="content" />
    <ProjectHero v-else :content="content" :projectId="projectId" />
    <HostingLink v-if="projectId === 'custom-websites'" />
    <div v-if="loadedPreviews" class="grid project-index">
      <nav class="project-index-links" :aria-label="t('projects')">
        <Link
          v-for="preview in loadedPreviews"
          :key="preview.slug"
          @pointermove="lightCard"
          @pointerleave="($event.currentTarget as HTMLElement).style.removeProperty('--light')"
          :to="`/oliver-stille/project/${preview.slug}`"
          :aria-current="preview.slug === projectId ? 'page' : undefined"
          data-sound="click"
        >
          <span class="number">{{ projectNumber(preview.slug) }}</span>
          <span class="destination" aria-hidden="true">{{ preview.slug === projectId ? "" : "↗" }}</span>
          <span class="object" aria-hidden="true">
            <img :src="'/assets/meta/objects/' + preview.slug + '.webp'" alt="" width="360" height="360" decoding="async" loading="lazy" />
          </span>
          <span class="name">{{ preview.title }}</span>
        </Link>
      </nav>
    </div>
    <div v-if="content.components?.length && projectId !== 'custom-websites' && projectId !== 'quick-fixes'" class="project-content-components">
      <div
        v-for="(component, index) in content.components"
        :key="`${component.type}-${index}`"
        class="grid project-content-grid"
      >
        <ProjectComponent :type="component.type" :props="component.props" :index="index" />
      </div>
    </div>
    <div class="grid project-content-next-project-grid">
      <Link
        v-if="nextProject"
        :to="`/oliver-stille/project/${nextProject.slug}`"
        replace
        class="project-content-next-project"
        data-sound="click"
      >
        <NextProject :project="nextProject" />
      </Link>
    </div>
  </Layout>
</template>

<style scoped lang="scss">
.project-index {
  padding: 0 var(--space-outer) var(--space-lg);
  &-links {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: clamp(6px, .92vw, 18px);
    margin-block: 16px;
    @include mixins.mq("lg") { grid-column: 2 / 12; }
    a {
      --ink: #72ffda;
      --rx: 0deg;
      --ry: 0deg;
      --light: 50%;
      position: relative;
      display: grid;
      justify-items: center;
      align-items: center;
      grid-template-rows: 1fr auto;
      border-radius: clamp(12px,1.3vw,24px);
      border: 1px solid #e3fbff24;
      box-shadow: inset 0 1px 0 #ffffff0f;
      padding: 24px 6px 12px;
      text-align: center;
      font-size: clamp(12px,1vw,17px);
      line-height: 1.15;
      letter-spacing: -.025em;
      color: #e9f2fb;
      text-decoration: none;
      transform-style: preserve-3d;
      background:
        radial-gradient(ellipse at var(--light) 3%,color-mix(in srgb,var(--ink) 17%,transparent),transparent 63%),
        linear-gradient(160deg,#10202b,#081016 76%);
    }
    a:nth-child(2){--ink:#87bbff}
    a:nth-child(3){--ink:#ffc65b}
    a:nth-child(4){--ink:#c6a9ff}
    a:nth-child(5){--ink:#ffab94}
    a:is(:hover,:focus-visible,[aria-current]) {
      border-color: color-mix(in srgb, var(--ink) 71%, transparent);
      color:var(--ink);
      box-shadow: inset 0 0 30px color-mix(in srgb, var(--ink) 9%, transparent);
    }
    a:focus-visible {outline:2px solid currentColor;outline-offset:3px}
    .number, .destination {
      position:absolute;
      top:12px;
      color:var(--ink);
      font-variant-numeric:tabular-nums;
      font-size:12px;
    }
    .number { left:12px; }
    .destination { right:12px; }
    [aria-current] .destination {
      top:15px;
      background:var(--ink);
      border-radius:100%;
      width:6px;
      height:6px;
      box-shadow:0 0 11px 1px var(--ink);
    }
    .object {
      width:min(73%,144px);
      aspect-ratio:1;
      display:grid;
      place-items:center;
      position:relative;
      transform-style:preserve-3d;
    }
    .object::before,.object::after{
      content:"";
      position:absolute;
      border-radius:50%;
    }
    .object::before{
      inset:4%;
      border:1px dashed color-mix(in srgb,var(--ink) 27%,transparent);
      transform:translateZ(-8px);
    }
    .object::after{
      bottom:2%;width:70%;height:9%;
      background:radial-gradient(closest-side,var(--ink),transparent);
      opacity:.28;
      filter:blur(3px);
    }
    img {width:90%;height:auto;transform:translateZ(14px);filter:drop-shadow(0 6px 6px #0007)}
    .name {display:grid;align-content:center;min-height:2.3em;overflow-wrap:anywhere}
    @media(prefers-reduced-motion:no-preference) and (hover:hover) {
      a {transition:transform .28s ease-out,border-color .2s}
      a:hover {transform:perspective(680px) translateY(-4px) rotateX(var(--rx)) rotateY(var(--ry))}
      img {transition:transform .36s cubic-bezier(.16,.68,.28,1.3)}
      a:is(:hover,:focus-visible) img {transform:translate3d(0,-4%,28px) scale(1.09)}
      a:is(:hover,:focus-visible) .object::before {animation:turn 18s linear infinite}
      @keyframes turn {to{transform:translateZ(-8px) rotate(360deg)}}
    }
    @media(max-width:740px) {
      grid-template-columns:repeat(2,minmax(0,1fr));
      a {padding:17px 6px 8px;}
      .object {width:84px;}
      .name {min-height:1.6em}
      a[aria-current] {grid-row:1;grid-column:span 2;display:flex;justify-content:center;gap:12px;padding:8px;}
      a[aria-current] .object {width:64px}
    }
  }
}

.project-content {
  color: var(--color-text-400);

  &-grid {
    row-gap: var(--space-sm);

    @include mixins.mq("md") {
      row-gap: var(--space-xxl);
    }
  }

  &-next-project {
    grid-column: 1 / 13;

    @include mixins.mq("md") {
      grid-column: 3 / 11;
    }

    @include mixins.mq("lg") {
      grid-column: 4 / 10;
    }

    @include mixins.mq("xl") {
      grid-column: 5 / 9;
    }

    &-grid {
      padding: 0 var(--space-outer);
      padding-top: var(--space-xl);
      padding-bottom: var(--space-xxxl);
    }
  }

  &-components {
    padding: 20px var(--space-outer);
    background-color: var(--color-background-400);
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-xxl);
    gap: var(--space-xxl);

    @include mixins.mq("md") {
      padding: 64px var(--space-outer);
    }
  }
}
</style>
