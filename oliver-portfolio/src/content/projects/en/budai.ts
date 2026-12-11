import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["javascript"],
  live: "/contact-info",
  description: "BudAI is the assistant on the Stilledev website. Visitors can ask about the studio or discuss an idea. A separate form handles private messages to Oliver.",
  components: [
    {
      // The still comes first: it is what the project card shows, and the video
      // below it needs a poster that matches the rest of the portfolio anyway.
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/budai-social.jpg",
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
