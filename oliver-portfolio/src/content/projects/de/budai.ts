import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["javascript"],
  live: "/contact-info",
  description: "BudAI ist der Assistent auf der Stilledev-Website. Besucher können Fragen zum Studio stellen oder eine Idee besprechen. Ein separates Formular ist für private Nachrichten an Oliver gedacht.",
  components: [
    {
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/budai-social.jpg",
        alt: "BudAI, der KI-Assistent von Stilledev",
      },
    },
    {
      type: "media",
      props: {
        type: "video",
        src: "/assets/video/budai-showcase.mp4",
        poster: "/assets/video/budai-showcase.webp",
        portrait: true,
        controls: true,
        alt: "Demo von BudAI Premium",
        caption: "BudAI Premium im Einsatz, von der Wahl des Gesprächsstils bis zum Wechsel zwischen Schwedisch und Englisch.",
      },
    },
  ],
} as const satisfies ProjectContent;
