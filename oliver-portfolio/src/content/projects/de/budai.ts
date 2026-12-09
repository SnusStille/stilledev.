import type { ProjectContent } from "../../types";

export default {
  title: "BudAI",
  theme: "dark",
  tags: ["node", "javascript"],
  live: "/?contact=1",
  description: "Stilledevs wichtigster KI-Verkaufs- und Studioassistent — hilft Unternehmen, Kundengespräche zu automatisieren, Leads zu qualifizieren und rund um die Uhr zu antworten.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "BudAI by Stilledev" } },
  ],
} as const satisfies ProjectContent;
