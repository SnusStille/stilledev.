import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["javascript"],
  description: import.meta.env.VITE_STILLE_ECOSYSTEM === "development" ? "#1 / Von der Idee zur Website. Stelle eine Frage oder erstelle deine eigene Website mit BudAI." : "BudAI ist der Assistent auf der Stilledev-Website. Besucher können Fragen zum Studio stellen oder eine Idee besprechen. Ein separates Formular ist für private Nachrichten ans Studio gedacht.",
  components: [
    {
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/budai-social.jpg?v=2",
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
        alt: "Frühe BudAI-Demo",
        caption: "Eine frühe Version von BudAI im Einsatz, von der Wahl des Gesprächsstils bis zum Wechsel zwischen Schwedisch und Englisch.",
      },
    },
  ],
} as const satisfies ProjectContent;
