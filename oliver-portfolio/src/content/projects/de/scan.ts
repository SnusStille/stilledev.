import type { ProjectContent } from "../../types";
export default {
  title: "Scan", theme: "dark", tags: ["node", "glsl"],
  description: "01　/　BudAI · Prüfe eine öffentliche Website kostenlos. Wähle die Ergebnisse, die du mit BudAI besprechen möchtest.",
  components: [{type:"media",props:{type:"video",src:"/oliver-profile/studio/scan.mp4",poster:"/oliver-profile/studio/scan.jpg",controls:true,alt:"Stilledev · Scan"}}]
} as const satisfies ProjectContent;
