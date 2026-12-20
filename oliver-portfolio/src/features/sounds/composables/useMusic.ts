import { onMounted, onUnmounted, watch } from "vue";
import { projectId } from "../../../composables/useRouteObserver";
import { transport } from "../definitions/music";
import { soundsEnabled } from "./useHowler";

export const useMusic = () => {
  const update = () => { soundsEnabled.value = transport()?.isPlaying() ?? false; };
  const filter = () => transport()?.setEnvironment("project", projectId.value !== null);
  watch(projectId, filter);
  onMounted(() => {
    update();
    filter();
    window.addEventListener("stilledev-music-state", update);
  });
  onUnmounted(() => window.removeEventListener("stilledev-music-state", update));
};
