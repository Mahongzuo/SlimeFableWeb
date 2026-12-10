import { centers, grade, sites, smooth, mix } from './plan.js';
// Each character reserves an entire city block. Dots retain small independent parcels.
// H houses, M motor court, S shops, P garage, E exhibition, A–F individual resorts.
const rows = [
  'HH.H.HH..HH',
  '.SMS.P.E.S.',
  'M.APEBC.PM.',
  'S.........S',
  'M.......D..',
  '.PEF.MS.P.S',
  'H.S.M..S.M.',
  'HH..HH.H.HH',
];
export const blocks = rows.map((row, k) =>
  Array.from(row, (type, j) => {
    if (type === '.' || sites[4].some((p) => p.j === j && p.k === k)) return null;
    const [x, z] = centers(4, j, k);
    return { x, z, y: grade(4, x, z), type, j, k };
  }),
);
export function pad(x, z, h) {
  const b = blocks[Math.floor(z / 144 + 4)]?.[Math.floor((x - 1400) / 160)];
  if (!b) return h;
  const f = smooth(68, 60, Math.abs(x - b.x)) * smooth(61, 53, Math.abs(z - b.z));
  return mix(h, b.y - 0.16, f);
}
