import type { ProjectContent } from "../../types";

export default {
  title: "StilleMäklarna",
  theme: "dark",
  tags: ["next", "react"],
  live: "https://stillemaklarna.vercel.app/",
  description: "05　/　Ein interaktives Website-Konzept für Julia Stille, Immobilienmaklerin in Helsingborg. Die Vorschau verbindet einen per Scrollen gesteuerten Film mit einer Vorstellung und Julias Kontaktdaten.",
  components: [
    {
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/stillemaklarna-social.jpg",
        alt: "Titelgrafik zum Projekt StilleMäklarna für Julia Stille",
      },
    },
  ],
} as const satisfies ProjectContent;
