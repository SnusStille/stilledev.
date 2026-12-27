<script setup lang="ts">
import { projectNumber } from "../../../content/projects";
import Layout from "../../../components/Layout.vue";
import HostingLink from "./HostingLink.vue";
import LaunchCheck from "./LaunchCheck.vue";
import StudioHero from "./StudioHero.vue";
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

watch(locale, loadPreviews);

onMounted(loadPreviews);
</script>

<template>
  <Layout class="project-content">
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
          :to="`/oliver-stille/project/${preview.slug}`"
          :aria-current="preview.slug === projectId ? 'page' : undefined"
          data-sound="click"
        >
          {{ projectNumber(preview.slug) }}　{{ preview.title }}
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
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 6px;
    width: fit-content;
    border: 1px solid var(--color-grayscale-500);
    border-radius: var(--radius-md);

    @include mixins.mq("lg") {
      grid-column: 2 / 12;
    }

    a {
      display: inline-flex;
      align-items: center;
      min-height: 38px;
      padding: 0 11px;
      border-radius: 5px;
      color: var(--color-text-300);
      font-size: var(--font-size-sm);
      text-decoration: none;
    }

    a:is(:hover, :focus-visible) { color: var(--color-text-400); }

    a[aria-current="page"] {
      color: var(--color-accent-text-400);
      background: var(--color-accent-400);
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
