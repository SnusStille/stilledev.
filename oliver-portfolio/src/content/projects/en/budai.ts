import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["node", "javascript"],
  live: "/?contact=1",
  description: "Stilledev’s flagship AI sales & studio assistant service — helping businesses automate customer conversations, qualify leads and answer inquiries 24/7.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "BudAI by Stilledev" } },
  ],
} as const satisfies ProjectContent;
