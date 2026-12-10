import { distanceDetail } from './distance.js';
import { squares } from './publicSpace.js';
import { life } from './life.js';
import { sites } from './survey.js';
import { paths } from './paths.js';
import { districts, vegetation } from './districts.js';
import { morocco, norway, falls } from './atlasNorth.js';
import { secret } from './underground.js';
import { trimPlanes } from './surfaces.js';
import { box, pave } from './kit.js';
import { london, spain } from './europe.js';
import { dubai, thailand, bali, zealand, skyline, paddies, gondola } from './east.js';
const builders = [london, spain, morocco, norway, dubai, thailand, bali, zealand];
export const BUILDERS = sites.map((list, i) => (c, w) => {
  w.water.area(i, ['harbour', 'sea', 'clear', 'harbour', 'clear', 'green', 'harbour', 'clear'][i], {
    x0: 24,
    x1: 2205,
    z0: -925,
    z1: 925,
    step: 5,
    level: 0,
    inside: (x, z) => c.h(x, z) < 1.3,
    shore: (x, z) => Math.max(0, -c.h(x, z)),
    flow: () => [0, 0],
  });
  w.shadows.preferFinerDisc = true;
  distanceDetail(c);
  paths(c);
  districts(c);
  for (let [n, x, z, a, b, y] of list) {
    let g = c.geo(x, z);
    c.clear(x, z, a, b);
    g.at(x, y, z, 0, () => {
      if (!['ronda', 'tower'].includes(n)) box(g, pave, 0, -1, 0, 2 * a, 1, 2 * b);
      builders[i]?.(c, g, n, x, y, z);
    });
  }
  if (i === 3) falls(c);
  if (!i || i === 4) skyline(c);
  if (i === 6) paddies(c);
  if (i === 7) gondola(c);
  squares(c);
  life(c);
  vegetation(c);
  secret(c);
  trimPlanes(c);
});
