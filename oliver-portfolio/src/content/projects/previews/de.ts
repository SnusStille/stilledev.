import type { ProjectPreview } from "../../types";

const existing = [{
  title: "Custom Websites",
  slug: "custom-websites",
  thumbnail: "/oliver-profile/studio/loom.jpg",
  description: "01　/　Powered by BudAI",
}, {
  title: "Quick Fixes",
  slug: "quick-fixes",
  thumbnail: "/oliver-profile/studio/pulse.jpg",
  description: "02　/　Powered by BudAI",
}, {
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interaktive Studio-Website",
}, {
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg?v=2",
  description: "Assistent für das Studio",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Website-Konzept für Immobilien",
}] as const satisfies ProjectPreview[];

export default (import.meta.env.VITE_STILLE_ECOSYSTEM === "development" ? [
  {"title": "BudAI", "slug": "budai", "thumbnail": "/oliver-profile/studio/budai.jpg", "description": "01　/　Von der Idee zur Website"},
  {"title": "Quick Fixes", "slug": "quick-fixes", "thumbnail": "/oliver-profile/studio/pulse.jpg", "description": "02　/　Kleine IT-Aufgaben"},
  {"title": "Automate", "slug": "automate", "thumbnail": "/oliver-profile/studio/automate.jpg", "description": "03　/　Weniger Wiederholung. Mehr Möglichkeiten."},
  {"title": "Scan", "slug": "scan", "thumbnail": "/oliver-profile/studio/scan.jpg", "description": "04　/　Potenzial deiner Website entdecken."},
  {"title": "Custom Websites", "slug": "custom-websites", "thumbnail": "/oliver-profile/studio/loom.jpg", "description": "Individuelle Website-Entwicklung"}, existing[2], existing[4]] : existing) satisfies ProjectPreview[];
