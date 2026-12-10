import { embeddedPortfolio, notifyScene } from "./scenePortfolio";

function replaceEmbeddedRoute(path: string) {
  window.history.replaceState(null, "", path.replace("/oliver-stille", "/oliver-experience"));
  notifyScene("stilledev-portfolio-route", { path });
}

export const useRouter = () => {
  const push = (path: string) => {
    if (typeof window !== "undefined") {
      // The intercepted pushState in useRoute.ts will automatically trigger path updates
      if (embeddedPortfolio) replaceEmbeddedRoute(path);
      else window.history.pushState(null, "", path);
    }
  };

  const replace = (path: string) => {
    if (typeof window !== "undefined") {
      // The intercepted replaceState in useRoute.ts will automatically trigger path updates
      if (embeddedPortfolio) replaceEmbeddedRoute(path);
      else window.history.replaceState(null, "", path);
    }
  };

  const back = () => {
    if (typeof window !== "undefined") {
      if (embeddedPortfolio) replaceEmbeddedRoute("/oliver-stille");
      else window.history.back();
    }
  };

  return {
    push,
    replace,
    back,
  };
};
