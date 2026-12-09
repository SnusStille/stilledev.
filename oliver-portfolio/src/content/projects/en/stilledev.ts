import type { ProjectContent } from "../../types";

export default {
  title: "Stilledev",
  theme: "dark",
  tags: ["javascript", "glsl"],
  live: "/",
  description: "Stilledev EF’s studio site pairs a WebGL scroll experience with a portfolio and a way to get in touch.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "Stilledev, Gothenburg, Sweden" } },
  ],
} as const satisfies ProjectContent;
