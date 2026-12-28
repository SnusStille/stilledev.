import { ref, onMounted, watch, type Ref } from "vue";
import { resources } from "../utils/resources";
declare global {
  interface Window {
    StilledevLoader?: {
      begin(): void; park(): void; set(value: number): void;
      finish(): void; fail(): void; readonly done: boolean;
    };
  }
}

export const preloaderVisible = ref(true);

export function fallback() {
  if (location.pathname.startsWith("/oliver-stille/project/")) return;
  if (window.StilledevLoader && !window.StilledevLoader.done) window.StilledevLoader.fail();
  else location.replace("/oliver-stille/basic");
}

// Resource completion starts scene setup. Only the renderer can report a
// drawable frame. Direct project links leave the room and dial dormant.
export const usePreloader = (project: Ref<string | null | undefined>) => {
  const studioOpened = ref(!project.value);
  const loader = window.StilledevLoader;
  let failed = false;
  function loadStudio() {
    if (failed) return fallback();
    studioOpened.value = true;
    loader?.begin();
    document.body.classList.add("is-loading");
    resources.once("failed", () => { failed = true; fallback(); });
    resources.on("progress", value => loader?.set(value));
    resources.once("ready", () => { preloaderVisible.value = false; });
    resources.startLoading();
  }
  if (studioOpened.value) onMounted(loadStudio);
  else {
    loader?.park();
    document.body.classList.remove("is-loading");
  }
  watch(project, id => {
    if (id && studioOpened.value) loader?.finish();
    else if (!id && (!studioOpened.value || failed)) loadStudio();
  });
  return studioOpened;
};
