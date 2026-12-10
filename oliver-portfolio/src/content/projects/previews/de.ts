import type { ProjectPreview } from "../../types";

export default [{
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interaktive Studio-Website",
}, {
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/stilledev-budai.svg",
  description: "Assistent für das Studio",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna.webp",
  description: "Website-Konzept für Immobilien",
}] as const satisfies ProjectPreview[];
