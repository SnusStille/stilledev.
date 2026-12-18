import type { ProjectContent } from "../../types";
export default {
  title: "Quick Fixes",
  theme: "dark",
  tags: ["node", "postgresql", "glsl"],
  description: "Domain verbinden, E-Mail einrichten oder ein Computerproblem lösen. Beschreibe dein Anliegen in eigenen Worten. Du bestimmst das Budget. Oliver bestätigt den Preis vor Beginn.",
  components: [{
    type: "media",
    props: {type:"video",src:"/oliver-profile/studio/pulse.mp4",poster:"/oliver-profile/studio/pulse.jpg",controls:true,alt:"Stilledev · Power switch"},
  }],
} as const satisfies ProjectContent;
