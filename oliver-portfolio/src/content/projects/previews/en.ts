import type { ProjectPreview } from "../../types";

const existing = [{
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg?v=2",
  description: "#1　/　An independent Stilledev product",
}, {
  title: "Custom Development",
  slug: "custom-websites",
  thumbnail: "/oliver-profile/studio/loom.jpg",
  description: "#2　/　Websites, apps, games, software and digital projects — made for your idea",
}, {
  title: "Quick Fixes",
  slug: "quick-fixes",
  thumbnail: "/oliver-profile/studio/pulse.jpg",
  description: "#3　/　Small, practical IT help",
}, {
  title: "Launch Check",
  slug: "launch-check",
  thumbnail: "/oliver-profile/studio/launch.jpg",
  description: "#4　/　Make a plan for your website, store or app launch",
}, {
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interactive studio website",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Real estate website concept",
}] as const satisfies ProjectPreview[];

export default existing satisfies ProjectPreview[];
