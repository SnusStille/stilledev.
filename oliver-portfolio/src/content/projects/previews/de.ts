import type { ProjectPreview } from "../../types";

export default [
  {
    title: "Stilledev",
    slug: "stilledev",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "Interaktive Studio-Website",
  },
  {
    title: "Stillemäklarna",
    slug: "stillemaklarna",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "Immobilien-Webplattform",
  },
  {
    title: "BudAI",
    slug: "budai",
    thumbnail: "/assets/meta/stilledev-social.jpg",
    description: "KI-Verkaufs- & Studioassistent",
  },
] as const satisfies ProjectPreview[];
