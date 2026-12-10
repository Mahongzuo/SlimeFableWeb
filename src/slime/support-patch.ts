// Heights relative to the moving foot. The density solver works in coordinates
// measured ABOVE this surface, keeping its flat contact skirt continuous.
export interface SupportPatch {
  side: number;
  step: number;
  heights: Float32Array;
}
export function patchHeight(p: SupportPatch, x: number, z: number) {
  const end = p.side - 1;
  const u = Math.max(0, Math.min(end, x / p.step + end / 2)),
    v = Math.max(0, Math.min(end, z / p.step + end / 2));
  const i = Math.min(end - 1, Math.floor(u)),
    j = Math.min(end - 1, Math.floor(v));
  const a = j * p.side + i,
    b = a + p.side,
    h = p.heights;
  return (h[a] + (h[a + 1] - h[a]) * (u - i)) * (1 - v + j) + (h[b] + (h[b + 1] - h[b]) * (u - i)) * (v - j);
}
// Draw particles back from tall steps instead of stretching the sheet up a wall.
export function constrainRim(p: SupportPatch, point: number[], spread: number) {
  const x = point[0],
    z = point[2],
    limit = 0.19 + spread * 0.42 + Math.max(0, point[1]);
  if (patchHeight(p, x, z) <= limit) return;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 6; i++) {
    const t = (lo + hi) / 2;
    if (patchHeight(p, x * t, z * t) > limit) hi = t;
    else lo = t;
  }
  point[0] = x * lo;
  point[2] = z * lo;
}
