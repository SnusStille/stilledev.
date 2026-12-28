import { nextTick, onUnmounted, ref, watch } from "vue";
import { projectId } from "./useRouteObserver";
import { lenis } from "./useScroll";

// The shared surface owns the visual transition. Layout, focus and scroll
// commit together without a CSS timer or a lock on Lenis.
export const isTransitioning = ref(false);
export const useProjectTransition = () => {
  const positions = new Map<string, number>();
  const key = () => (window as Window & {navigation?: {currentEntry?: {key: string}}})
    .navigation?.currentEntry?.key || location.pathname;
  let current = key();
  let studioY = 0;
  let opener: HTMLElement | null = null;
  let traversal = false;
  const onPop = () => { traversal = true; queueMicrotask(() => { traversal = false; }); };
  window.addEventListener("popstate", onPop);
  onUnmounted(() => window.removeEventListener("popstate", onPop));

  watch(projectId, (id, oldId, invalidate) => {
    const back = traversal;
    positions.set(current, window.scrollY);
    current = key();
    if (oldId === null) {
      studioY = window.scrollY;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    const y = (back ? positions.get(current) : undefined) ?? (id ? 0 : studioY);
    let stale = false;
    invalidate(() => { stale = true; });
    isTransitioning.value = true;
    nextTick(() => {
      if (stale) return;
      isTransitioning.value = false;
      const heading = document.querySelector<HTMLElement>(".project-visible h1");
      if (heading) heading.tabIndex = -1;
      (id ? heading : opener)?.focus({ preventScroll: true });
      lenis.value?.resize();
      if (lenis.value) lenis.value.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top:y, behavior:"instant" });
    });
  }, { flush: "sync" });

  return { isTransitioning };
};
