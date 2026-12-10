import { createApp } from "vue";
import "./assets/styles/index.scss";
import App from "./App.vue";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { projectId } from "./composables/useRouteObserver";

gsap.registerPlugin(ScrollTrigger);

const probe = matchMedia("(prefers-reduced-motion: reduce)").matches
  ? null
  : document.createElement("canvas").getContext("webgl2");
if (probe) {
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  createApp(App).mount("#app");
} else {
  const projectAnchor = projectId.value ? `#${projectId.value}` : "";
  window.location.replace(`/oliver-stille/basic${projectAnchor}`);
}
