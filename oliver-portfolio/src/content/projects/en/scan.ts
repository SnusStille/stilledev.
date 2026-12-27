import type { ProjectContent } from "../../types";
export default {
  title: "Scan", theme: "dark", tags: ["node", "glsl"],
  description: "01　/　BudAI · Check a public website for free. See what needs attention and choose what to discuss with BudAI.",
  components: [{type:"media",props:{type:"video",src:"/oliver-profile/studio/scan.mp4",poster:"/oliver-profile/studio/scan.jpg",controls:true,alt:"Stilledev · Scan"}}]
} as const satisfies ProjectContent;
