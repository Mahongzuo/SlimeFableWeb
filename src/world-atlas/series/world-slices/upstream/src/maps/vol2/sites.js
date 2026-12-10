// Local grades and reservations in metres. Shared with the terrain worker.
import { smooth, lerp } from '../../lib/math.js';
// x,z,half-width,half-depth,finished grade,blend,rounded corner
export const sites = [
  [[1160, 103, 54, 22, 6, 13, 12]],
  [
    [1460, -450, 109, 103, 9.2, 12, 67],
    [1640, -450, 95, 54, 9.2, 10, 2],
    [1820, -450, 104, 105, 9.2, 12, 8],
    [1635, -350, 89, 40, 9.2, 5, 6],
    [1690, -553, 141, 42, 9.2, 7, 5],
    [1460, -343, 12, 15, 9.2, 3, 0],
    [1739, -330, 11, 22, 9.2, 3, 0],
  ],
  [[1070, 20, 58, 36, 32, 46, 14]],
  [[1110, -160, 84, 72, 70, 57, 62]],
  [[1518, 225, 16, 82, null, 0, 0]],
  [[1350, 160, 68, 63, 78, 39, 48]],
  [[1310, 60, 37, 37, 24, 29, 24]],
  [[1700, -368, 114, 121, 18, 32, 12]],
];
export function distance(x, z, [cx, cz, w, d, , , r]) {
  const a = Math.abs(x - cx) - w + r,
    b = Math.abs(z - cz) - d + r;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r;
}
export function grade(w, x, z, o) {
  for (const site of sites[w]) {
    const [cx, cz, a, b, h, f] = site;
    if (h === null || Math.abs(x - cx) > a + f || Math.abs(z - cz) > b + f) continue;
    const t = smooth(f, 0, distance(x, z, site));
    // Moray's terraces descend below the lip of the basin.
    const floor = w === 3 ? h - Math.max(0, 64 - Math.hypot(x - cx, z - cz)) * 0.39 : h;
    let target = floor;
    if (w === 5) {
      // Embed the auditorium in a grassy bank, leaving the orchestra and entry level.
      const r = Math.hypot(x - cx, z - cz),
        theta = Math.abs(Math.atan2(x - cx, z - cz));
      target += smooth(1.96, 1.74, theta) * smooth(86, 60, r) * Math.max(0, Math.min(18, (r - 20) * 0.415));
    }
    o.h = lerp(o.h, target, t);
    o.g *= 1 - t * (w === 5 ? smooth(64, 58, Math.hypot(x - cx, z - cz)) : 1);
  }
}
