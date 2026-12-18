import type { ProjectContent } from "../../types";
export default {
  title: "Custom Development",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "Bring ein beliebiges digitales Projekt mit — ein Spiel, eine App, eine Website, Software, ein Tool, eine Integration oder etwas ganz Neues. BudAI hilft beim Projektbrief; Stilledev prüft den Umfang und erstellt ein persönliches Angebot.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/loom.mp4",poster:"/oliver-profile/studio/loom.jpg",controls:true,alt:"Stilledev · Signal loom"},
  }],
} as const satisfies ProjectContent;
