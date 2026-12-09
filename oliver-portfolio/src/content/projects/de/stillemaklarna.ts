import type { ProjectContent } from "../../types";

export default {
  title: "Stillemäklarna",
  theme: "dark",
  tags: ["next", "react"],
  live: "https://stillemaklarna.vercel.app/",
  description: "Eine moderne Immobilienplattform für Stillemäklarna mit klarer Objektpräsentation, responsivem Design und schneller Navigation.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "Stillemäklarna" } },
  ],
} as const satisfies ProjectContent;
