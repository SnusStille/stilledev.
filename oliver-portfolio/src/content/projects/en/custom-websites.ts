import type { ProjectContent } from "../../types";
export default {
  title: "Custom Websites",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "01　/　Powered by BudAI<br>Bring a rough idea. Leave with a website brief, a price range in SEK and a delivery window. Stilledev reviews every request personally.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/loom.mp4",poster:"/oliver-profile/studio/loom.jpg",controls:true,alt:"Stilledev · Signal loom"},
  }],
} as const satisfies ProjectContent;
