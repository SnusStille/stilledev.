import type { ProjectContent } from "../../types";

export default {
  title: "StilleMäklarna",
  theme: "dark",
  tags: ["next", "react"],
  live: "https://stillemaklarna.vercel.app/",
  description: "05　/　An interactive website concept for Julia Stille, a real estate agent in Helsingborg. The preview pairs a scroll-driven film with a presentation of Julia and her contact details.",
  components: [
    {
      type: "media",
      props: {
        type: "image",
        src: "/assets/meta/stillemaklarna-social.jpg",
        alt: "StilleMäklarna project artwork for Julia Stille",
      },
    },
  ],
} as const satisfies ProjectContent;
