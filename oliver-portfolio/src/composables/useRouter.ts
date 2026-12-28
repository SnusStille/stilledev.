export const useRouter = () => {
  const push = (path: string) => {
    if (typeof window !== "undefined") {
      if (path === location.pathname + location.search + location.hash) return;
      window.history.pushState(null, "", path);
      window.dispatchEvent(new Event("route-change"));
    }
  };

  const replace = (path: string) => {
    if (typeof window !== "undefined") {
      // The intercepted replaceState in useRoute.ts will automatically trigger path updates
      window.history.replaceState(null, "", path);
      window.dispatchEvent(new Event("route-change"));
    }
  };

  const back = () => {
    if (typeof window !== "undefined") {
      window.history?.back?.();
    }
  };

  return {
    push,
    replace,
    back,
  };
};
