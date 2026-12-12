import { createApp } from "vue";
import "./assets/styles/index.scss";
import App from "./App.vue";
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import { projectId } from "./composables/useRouteObserver";

gsap.registerPlugin(ScrollTrigger);

// The WebGL2 check is hardware, and only hardware: a machine that cannot
// run the scene gets the basic page. Reduced motion is not a reason to
// send somebody back to the studio landing page — the Labs door has to
// open for every browser that holds a devmode session, and this redirect
// once made the door look permanently shut.
const probe = document.createElement("canvas").getContext("webgl2");
if (probe) {
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  createApp(App).mount("#app");
} else {
  const projectAnchor = projectId.value ? `#${projectId.value}` : "";
  window.location.replace(`/oliver-stille/basic${projectAnchor}`);
}
