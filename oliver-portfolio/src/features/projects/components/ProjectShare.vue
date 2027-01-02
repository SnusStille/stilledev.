<script setup lang="ts">
import { computed } from "vue";
import { locale } from "../../../i18n/store";
import { t } from "../../../i18n/utils/translate";
import { projectNumber } from "../../../content/projects";

defineProps<{ id: string; title: string }>();
const canCopy = Boolean(navigator.clipboard?.writeText);
const cardLabel = computed(() => locale.value === "de" ? "Projektkarte" : "Project card");
</script>

<template>
  <div class="project-share" :key="id">
    <div class="links">
      <button type="button" aria-haspopup="dialog" :aria-label="cardLabel" :title="cardLabel" :data-project-card="id" :data-card-title="title"
        :data-card-number="projectNumber(id)" :data-card-lang="locale">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="6" width="18" height="13" rx="3" transform="rotate(-12 12 12)" />
          <path d="m6 11 7-1.5m-6 5 4-1M17 11v4m-2-2h4"/>
        </svg>
        <span>{{ cardLabel }}</span>
      </button>
      <button v-if="canCopy" type="button" :title="t('copy-project-link')" :aria-label="t('copy-project-link')"
        :data-copy-text="'https://www.stilledev.se/oliver-stille/project/' + id"
        :data-copy-done="t('project-link-copied')">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="8" y="8" width="12" height="12" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>
        </svg>
      </button>
      <span data-copy-feedback role="status"></span>
    </div>
  </div>
</template>

<style scoped>
.project-share {font:400 12px/1.3 nbarchitekt,monospace;color:#e3f6f9;position:absolute;z-index:3;top:calc(var(--height-header)*.5 - 23px);right:var(--space-outer);width:fit-content;pointer-events:auto}
.links {display:flex;align-items:center;border:1px solid #c9fcff42;border-radius:32px;background:#0a1a2180}
.links button {display:flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 16px;cursor:pointer;border:none;background:none;color:inherit;font:inherit;border-radius:30px}
.links button + button {width:44px;position:relative;padding:0}
.links button + button::before {position:absolute;content:"";left:0;height:18px;border-left:1px solid #c9fcff42}
.links button:is(:hover,:focus-visible) {background:#ddfff71a;color:white}
.links button:focus-visible {outline:2px solid #c3fff4;outline-offset:3px}
[data-copy-feedback]:not(:empty) {position:absolute;top:calc(100% + 5px);left:0;max-width:100%;overflow-wrap:anywhere;z-index:2;padding:6px 10px;border-radius:8px;color:#c3fff4;background:#07161d}
@media(max-width:480px) {
  .links button:first-child {gap:6px;padding:0 10px;font-size:11px}
}
@media(max-width:399px) {
  .links button:first-child span {display:none}
  .links button:first-child {width:44px}
  [data-copy-feedback]:not(:empty) {left:auto;right:0;width:max-content;max-width:65vw}
}
</style>
