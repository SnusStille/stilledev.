import type { ProjectContent } from "../../types";
export default {
  title: "Automate", theme: "dark", tags: ["node", "glsl"],
  description: "01　/　BudAI · Connect email, customer follow-ups, reports, CRM and bots. Describe your routine and ask Oliver for an individual quote.",
  components: [{type:"media",props:{type:"video",src:"/oliver-profile/studio/automate.mp4",poster:"/oliver-profile/studio/automate.jpg",controls:true,alt:"Stilledev · Automate"}}]
} as const satisfies ProjectContent;
