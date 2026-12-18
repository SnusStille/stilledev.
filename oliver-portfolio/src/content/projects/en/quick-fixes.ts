import type { ProjectContent } from "../../types";
export default {
  title: "Quick Fixes",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "Connect a domain, set up email or get your computer working again. Describe one small problem in your own words. You set the budget. Oliver confirms the price before any work begins.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/pulse.mp4",poster:"/oliver-profile/studio/pulse.jpg",controls:true,alt:"Stilledev · Power switch"},
  }],
} as const satisfies ProjectContent;
