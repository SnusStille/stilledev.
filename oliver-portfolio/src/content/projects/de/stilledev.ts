import type { ProjectContent } from "../../types";

export default {
  title: "Stilledev",
  theme: "dark",
  tags: ["javascript", "glsl"],
  live: "/",
  description: "Die Website von Stilledev EF verbindet eine WebGL-Scroll-Erfahrung mit einem Portfolio und Kontaktmöglichkeiten.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "Stilledev, Gothenburg, Sweden" } },
  ],
} as const satisfies ProjectContent;
