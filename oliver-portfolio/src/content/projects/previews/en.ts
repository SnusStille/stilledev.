import type { ProjectPreview } from "../../types";

export default [{
  title: "Stilledev",
  slug: "stilledev",
  thumbnail: "/assets/meta/stilledev-social.jpg",
  description: "Interactive studio website",
}, {
  title: "BudAI",
  slug: "budai",
  thumbnail: "/assets/meta/stilledev-budai.svg",
  description: "Studio assistant",
}] as const satisfies ProjectPreview[];
