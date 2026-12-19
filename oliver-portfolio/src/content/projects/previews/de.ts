import type { ProjectPreview } from "../../types";

const existing = [{
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg?v=2",
  description: "#1　/　Ein unabhängiges Produkt von Stilledev",
}, {
  title: "Custom Development",
  slug: "custom-websites",
  thumbnail: "/oliver-profile/studio/loom.jpg",
  description: "#2　/　Websites, Apps, Spiele, Software und digitale Projekte — passend zu deiner Idee",
}, {
  title: "Quick Fixes",
  slug: "quick-fixes",
  thumbnail: "/oliver-profile/studio/pulse.jpg",
  description: "#3　/　Praktische Hilfe bei kleinen IT-Problemen",
}, {
  title: "Launch Check",
  slug: "launch-check",
  thumbnail: "/oliver-profile/studio/launch.jpg",
  description: "#4　/　Den Start deiner Website, deines Shops oder deiner App planen",
}, {
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interaktive Studio-Website",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Immobilien-Website-Konzept",
}] as const satisfies ProjectPreview[];

export default existing satisfies ProjectPreview[];
