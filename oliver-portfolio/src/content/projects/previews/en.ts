import type { ProjectPreview } from "../../types";

const existing = [{
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/budai-social.jpg?v=2",
  description: "An independent Stilledev product",
}, {
  title: "Custom Development",
  slug: "custom-websites",
  thumbnail: "/oliver-profile/studio/loom.jpg",
  description: "Websites, apps, games, software and digital projects — made for your idea",
}, {
  title: "Quick Fixes",
  slug: "quick-fixes",
  thumbnail: "/oliver-profile/studio/pulse.jpg",
  description: "Small, practical IT help",
}, {
  title: "Launch Check",
  slug: "launch-check",
  thumbnail: "/oliver-profile/studio/launch.jpg",
  description: "Make a plan for your website, store or app launch",
}, {
  title: "StilleMäklarna",
  slug: "stillemaklarna",
  thumbnail: "/assets/meta/stillemaklarna-social.jpg",
  description: "Real estate website concept",
}] as const satisfies ProjectPreview[];

export default existing satisfies ProjectPreview[];
