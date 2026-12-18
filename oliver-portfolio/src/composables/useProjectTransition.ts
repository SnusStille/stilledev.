import { ref, watch } from "vue";
import { projectId } from "./useRouteObserver";

export const ROUTE_TRANSITION_DURATION = 500;
export const isTransitioning = ref(false);

let timeout: ReturnType<typeof setTimeout> | null = null;

export const useProjectTransition = () => {
  watch(projectId, (newId, oldId) => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }

    const entering = oldId === null && newId !== null;
    const leaving = oldId !== null && newId === null;

    // Switching between project pages does not need an overlay transition.
    // Importantly, it must also release any lock held by a superseded timer.
    if (!entering && !leaving) {
      isTransitioning.value = false;
      return;
    }

    isTransitioning.value = true;
    timeout = setTimeout(() => {
      isTransitioning.value = false;
      timeout = null;
    }, ROUTE_TRANSITION_DURATION);
  });

  return { isTransitioning };
};
