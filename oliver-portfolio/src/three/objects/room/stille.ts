export function stille(t: number) {
  const half = t < 0 ? 1 : -1;
  const a = Math.abs(t) * 4.12;
  const x = 56 * Math.sin(a);
  const y = 44 * (1 - Math.cos(a));
  return [-half * x, -half * y] as const;
}
