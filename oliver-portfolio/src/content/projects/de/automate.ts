import type { ProjectContent } from "../../types";
export default {
  title: "Automate", theme: "dark", tags: ["node", "glsl"],
  description: "01　/　BudAI · Verbinde E-Mails, Kundenanfragen und Berichte. Beschreibe deinen Alltag und frage Oliver nach einem Angebot.",
  components: [{type:"media",props:{type:"video",src:"/oliver-profile/studio/automate.mp4",poster:"/oliver-profile/studio/automate.jpg",controls:true,alt:"Stilledev · Automate"}}]
} as const satisfies ProjectContent;
