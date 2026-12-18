import type { ProjectContent } from "../../types";
export default {
  title: "Custom Development",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "Bring any idea — a game, app, website, software tool, integration or other digital project. BudAI helps shape a clear project brief; Stilledev reviews the scope and follows up with a personal proposal.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/loom.mp4",poster:"/oliver-profile/studio/loom.jpg",controls:true,alt:"Stilledev · Signal loom"},
  }],
} as const satisfies ProjectContent;
