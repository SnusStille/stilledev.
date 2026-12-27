import type { Locale } from "../../i18n/types";

export const projectIds = ["budai", "custom-websites", "quick-fixes", "launch-check", "stillemaklarna"] as const;

export function projectNumber(slug: string): string {
  const index = projectIds.findIndex(id => id === slug);
  return index < 0 ? "" : String(index + 1).padStart(2, "0");
}

function simplifyModules(glob: Record<string, any>) {
  const result: Record<string, any> = {};
  for (const [path, mod] of Object.entries(glob)) {
    const match = path.match(/\/([a-z0-9_-]+)\.ts$/i);
    if (match) result[match[1] as string] = mod;
  }
  return result;
}

export const projectModules = {
  de: simplifyModules(import.meta.glob(["./de/*.ts", "!./de/{scan,automate,stilledev}.ts"], { eager: true })),
  en: simplifyModules(import.meta.glob(["./en/*.ts", "!./en/{scan,automate,stilledev}.ts"], { eager: true })),
} as const satisfies Record<Locale, Record<string, any>>;
