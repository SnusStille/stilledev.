import { ref, onMounted, watch, type Ref } from "vue";
import { resources } from "../utils/resources";
declare global {
  interface Window {
    StilledevLoader?: { set: (value: number) => void; finish: () => void };
  }
}

export const preloaderVisible = ref(true);

// A direct project link loads the room only if the visitor returns to Labs.
export const usePreloader = (project:Ref<string|null|undefined>) => {
  const studioOpened=ref(!project.value);
  const root = document.getElementById("studio-dawn");
  function finish() {
    window.StilledevLoader?.finish();
    document.body.classList.remove("is-loading");
    preloaderVisible.value = false;
  }
  function loadStudio() {
    studioOpened.value = true;
    if (resources.isReady) return finish();
    if (root) root.hidden = false;
    document.body.classList.add("is-loading");
    resources.on("progress", value => window.StilledevLoader?.set(value));
    resources.once("ready", finish);
    resources.startLoading();
  }
  if(studioOpened.value) onMounted(loadStudio);
  else {
    if (root) root.hidden = true;
    document.body.classList.remove("is-loading");
    const stop=watch(project,id=>{
      if(!id) {stop(); loadStudio();}
    });
  }
  return studioOpened;
};
