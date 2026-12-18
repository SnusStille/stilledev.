// Shared by the two desk screens, SVG export and the point-cloud projector.
// No display or clock dependencies: a frozen phase reproduces the same print.
export const patterns = ["Tide", "Knot", "Corona"] as const;
export type Pattern = (typeof patterns)[number];

export function sculpture(t: number, phase = 0, pattern: Pattern = "Tide") {
  const { cos, sin } = Math;
  if (pattern === "Knot") {
    const radius = 78 + 37 * cos(3 * t + phase);
    return [radius * cos(2 * t), radius * sin(2 * t), 37 * sin(3 * t + phase)] as const;
  }
  if (pattern === "Corona") {
    const radius = 83 + 21 * sin(12 * t - phase) + 13 * cos(4 * t + phase);
    return [radius * cos(t), radius * sin(t), 24 * cos(12 * t - phase)] as const;
  }
  const r = 76 + 28 * cos(5 * t + phase);
  return [r * cos(t) + 14 * cos(8 * t), r * sin(t) - 14 * sin(8 * t), 30 * sin(5 * t + phase)] as const;
}

export function tide(t: number, phase = 0, pattern: Pattern = "Tide") {
  const [x, y] = sculpture(t, phase, pattern);
  return [x, y] as const;
}

// A visitor's last print stays in this tab, including when leaving the desk.
export const projection = { pattern: "Tide" as Pattern, phase: 0, revision: 0 };
