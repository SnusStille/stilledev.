import type { Locale } from "../../i18n/types";

export const projectIds = import.meta.env.VITE_STILLE_ECOSYSTEM === "development" ? ["budai", "quick-fixes", "automate", "scan", "custom-websites", "stilledev", "stillemaklarna"] as const : ["custom-websites", "quick-fixes", "stilledev", "budai", "stillemaklarna"] as const;

function simplifyModules(glob: Record<string, any>) {
  const result: Record<string, any> = {};
  for (const [path, mod] of Object.entries(glob)) {
    const match = path.match(/\/([a-z0-9_-]+)\.ts$/i);
    if (match) result[match[1] as string] = mod;
  }
  return result;
}

export const projectModules = {
  de: simplifyModules(import.meta.glob("./de/*.ts", { eager: true })),
  en: simplifyModules(import.meta.glob("./en/*.ts", { eager: true })),
} as const satisfies Record<Locale, Record<string, any>>;
