import type { ProjectContent } from "../../types";

export default {
  title: "Stillemäklarna",
  theme: "dark",
  tags: ["next", "react"],
  live: "https://stillemaklarna.vercel.app/",
  description: "A modern real-estate platform built for Stillemäklarna, combining clean property presentation, responsive layout and fast navigation.",
  components: [
    { type: "media", props: { type: "image", src: "/assets/meta/stilledev-social.jpg", alt: "Stillemäklarna" } },
  ],
} as const satisfies ProjectContent;
