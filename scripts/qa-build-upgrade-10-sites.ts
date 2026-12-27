import { PlanetSurface, planets, V } from '../src/star/world';
import { regions } from '../src/world-atlas/core/catalog';
import { space, landmarks } from '../src/star/settlement';
import { readFileSync, writeFileSync } from 'node:fs';
const template = JSON.parse(readFileSync('qa/evidence/build-upgrade/doors/legacy.json', 'utf8')).life.home
  .placed[0];
const placed = (i: number, w = 7) => {
  const p = structuredClone(template);
  p.width = p.depth = w;
  p.yaw = ((i % 8) * Math.PI) / 4;
  Object.assign(p.house.design, {
    width: w,
    depth: w,
    height: 3,
    floors: w === 7 ? 2 : 1,
    partition: 0,
    window: i % 6,
    trim: i % 6,
    wall: i % 6,
    style: i % 6,
  });
  return p;
};
const stars = {};
for (const [i, p] of planets.entries()) {
  const g = new PlanetSurface(p),
    base = landmarks(g);
  outer: for (const w of [7, 5, 4, 3]) {
    const r = Math.SQRT1_2 * w;
    if (r > g.r * 0.31) continue;
    for (let j = 0; j < 4500; j++) {
      const n = new V().setFromSphericalCoords(1, Math.acos(1 - (2 * (j + 0.5)) / 4500), j * 2.4);
      if (!space(g, n, r, base)) continue;
      const { house, itemId, id, yaw } = placed(i, w);
      stars[p.id] = {
        built: [
          {
            asset: itemId,
            kind: '建筑',
            name: '自建住宅',
            house,
            id,
            n: n.toArray(),
            width: w,
            depth: w,
            yaw,
            scale: 1,
            paid: 9,
            r,
          },
        ],
      };
      console.log(p.id, g.r, w);
      break outer;
    }
  }
  if (!stars[p.id]) throw Error(p.id);
}
writeFileSync(
  'qa/evidence/build-upgrade/worlds/sites.json',
  JSON.stringify({ stars, regions: regions.map(({ id, n, i }) => ({ id, n, i, prop: placed(i) })) })
);
