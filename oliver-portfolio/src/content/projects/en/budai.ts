import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["javascript"],
  description: import.meta.env.VITE_STILLE_ECOSYSTEM === "development" ? "#1 / Imagine it. Build it. Enter the free Playground, ask a question or turn an idea into a working website." : "BudAI is the assistant on the Stilledev website. Visitors can ask about the studio or discuss an idea. A separate form handles private messages to the studio.",
  components: [
    {
      // The still comes first: it is what the project card shows, and the video
      // below it needs a poster that matches the rest of the portfolio anyway.
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/budai-social.jpg?v=2",
        alt: "BudAI, the AI assistant by Stilledev",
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
        alt: "BudAI Premium showcase",
        caption: "BudAI Premium in action, from choosing a conversation style to switching between Swedish and English.",
      },
    },
  ],
} as const satisfies ProjectContent;
