import type { ProjectPreview } from "../../types";

export default [{
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interaktive Studio-Website",
}, {
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg",
  description: "Assistent für das Studio",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Website-Konzept für Immobilien",
}] as const satisfies ProjectPreview[];
