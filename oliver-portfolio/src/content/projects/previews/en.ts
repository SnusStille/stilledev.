import type { ProjectPreview } from "../../types";

export default [
  {
    title: "Stilledev",
    slug: "stilledev",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "Interactive studio website",
  },
  {
    title: "Stillemäklarna",
    slug: "stillemaklarna",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "Real-estate web platform",
  },
  {
    title: "BudAI",
    slug: "budai",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "AI sales & studio assistant",
  },
] as const satisfies ProjectPreview[];
