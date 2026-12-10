import { regions } from './regions.js';
import { identity } from './identity.js';
import { quarters } from './quarters.js';
import { levels } from './lod.js';
import { landscape } from './landscape.js';
import { roads } from './roads.js';
import { city, wild } from './districts.js';
import { icons } from './icons.js';
import { trimGeometry } from '../vol4/surfaces.js';
import { sites, names } from './plan.js';
import { life } from './life.js';
export const BUILDERS = names.map((_, i) => (c, w) => {
  w.shadows.preferFinerDisc = true;
  w.water.area(i, ['harbour', 'harbour', 'clear', 'green', 'clear', 'sea', 'harbour', 'harbour'][i], {
    x0: 24,
    x1: 3502,
    z0: -1350,
    z1: 1350,
    step: 7,
    level: 0,
    inside: (x, z) => c.h(x, z) < 1.5,
    shore: (x, z) => Math.max(0, -c.h(x, z)),
    flow: () => [0, 0],
  });
  roads(c);
  icons(c);
  city(c);
  quarters(c);
  regions(c);
  wild(c);
  life(c);
  landscape(c);
  identity(c);
  // Subtract coplanar fragments in the landmark cells before making the three index levels.
  // Keep each spatial bin local so disconnected cities cannot mask one another.
  w.trimStats ??= [];
  let cells = new Set(sites[i].map((p) => c.geo(p.x, p.z))),
    before = 0,
    after = 0;
  for (let g of cells) {
    before += g.idx.length / 3;
    trimGeometry(g);
    after += g.idx.length / 3;
  }
  w.trimStats.push({ i, cells: cells.size, before, after });
  levels(c);
});
