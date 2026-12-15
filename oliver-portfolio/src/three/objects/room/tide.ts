export function tide(t: number, phase = 0) {
  const { cos, sin } = Math;
  const r = 76 + 28 * cos(5 * t + phase);
  const x = r * cos(t) + 14 * cos(8 * t);
  const y = r * sin(t) - 14 * sin(8 * t);
  return [x, y] as const;
}
