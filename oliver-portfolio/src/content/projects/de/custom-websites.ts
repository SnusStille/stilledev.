import type { ProjectContent } from "../../types";
export default {
  title: "Custom Websites",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "01　/　Powered by BudAI<br>Von der Idee zum Website-Konzept mit Preisspanne in SEK und Zeitrahmen. Stilledev prüft jede Anfrage persönlich.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/loom.mp4",poster:"/oliver-profile/studio/loom.jpg",controls:true,alt:"Stilledev · Signal loom"},
  }],
} as const satisfies ProjectContent;
