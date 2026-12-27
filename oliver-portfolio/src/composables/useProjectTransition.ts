import { nextTick, ref, watch } from "vue";
import { projectId } from "./useRouteObserver";

export const ROUTE_TRANSITION_DURATION = 500;
export const isTransitioning = ref(false);

let timeout: ReturnType<typeof setTimeout> | null = null;

export const useProjectTransition = () => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let studioY = 0;
  let opener: HTMLElement | null = null;
  watch(projectId, (newId, oldId) => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = null;
    }

    const entering = oldId === null && newId !== null;
    const leaving = oldId !== null && newId === null;

    if (entering) {
      studioY = window.scrollY;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    function finish() {
      isTransitioning.value = false;
      nextTick(() => {
        if (projectId.value !== newId) return;
        if (leaving) {
          window.scrollTo({ top: studioY, behavior: "instant" });
          opener?.focus({ preventScroll: true });
        } else {
          const heading = document.querySelector<HTMLElement>(".project-visible h1");
          if (heading) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
          }
        }
      });
    }
    // Switching between project pages does not need an overlay transition.
    // Importantly, it must also release any lock held by a superseded timer.
    if (reduced.matches || (!entering && !leaving)) {
      finish();
      return;
    }

    isTransitioning.value = true;
    timeout = setTimeout(() => {
      finish();
      timeout = null;
    }, ROUTE_TRANSITION_DURATION);
  });

  return { isTransitioning };
};
