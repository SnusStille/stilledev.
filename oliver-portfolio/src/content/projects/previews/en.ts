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
  description: "Interactive studio website",
}, {
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg?v=2",
  description: "Studio assistant",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Real estate website concept",
}] as const satisfies ProjectPreview[];

export default (import.meta.env.VITE_STILLE_ECOSYSTEM === "development" ? [
  {"title": "BudAI", "slug": "budai", "thumbnail": "/oliver-profile/studio/budai.jpg", "description": "01　/　Imagine it. Build it."},
  {"title": "Quick Fixes", "slug": "quick-fixes", "thumbnail": "/oliver-profile/studio/pulse.jpg", "description": "02　/　Small IT tasks"},
  {"title": "Automate", "slug": "automate", "thumbnail": "/oliver-profile/studio/automate.jpg", "description": "03　/　Less repetition. More possibilities."},
  {"title": "Scan", "slug": "scan", "thumbnail": "/oliver-profile/studio/scan.jpg", "description": "04　/　Discover your website’s potential."},
  {"title": "Custom Websites", "slug": "custom-websites", "thumbnail": "/oliver-profile/studio/loom.jpg", "description": "Personal website development"}, existing[2], existing[4]] : existing) satisfies ProjectPreview[];
