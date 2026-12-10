import { createApp } from "vue";
import "./assets/styles/index.scss";
import "./assets/styles/scene-portfolio.scss";
import App from "./App.vue";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { projectId } from "./composables/useRouteObserver";

import { embeddedPortfolio, notifyScene } from "./composables/scenePortfolio";

gsap.registerPlugin(ScrollTrigger);

if (embeddedPortfolio) {
  document.documentElement.classList.add("is-scene-portfolio");
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (link?.origin !== location.origin) return;
    if (link.pathname === "/" && new URL(link.href).searchParams.has("contact")) {
      event.preventDefault();
      notifyScene("stilledev-portfolio-contact");
    } else if (link.pathname === "/") {
      event.preventDefault();
      notifyScene("stilledev-portfolio-home");
    }
  });
  window.addEventListener("message", event => {
    if (event.source === window.parent && event.origin === location.origin && event.data?.type === "stilledev-portfolio-hidden") {
      document.querySelectorAll("video[controls]").forEach(node => (node as HTMLVideoElement).pause());
    }
  });
}

const probe = matchMedia("(prefers-reduced-motion: reduce)").matches
  ? null
  : document.createElement("canvas").getContext("webgl2");
if (probe) {
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  createApp(App).mount("#app");
} else {
  const projectAnchor = projectId.value ? `#${projectId.value}` : "";
  window.location.replace(`/oliver-stille/basic${embeddedPortfolio ? "?embedded=1" : ""}${projectAnchor}`);
}
