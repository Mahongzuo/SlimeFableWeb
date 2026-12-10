import { china } from './countries/china.js';
import { france } from './countries/france.js';
import { italy } from './countries/italy.js';
import { peru } from './countries/peru.js';
import { switzerland } from './countries/switzerland.js';
import { greece } from './countries/greece.js';
import { turkey } from './countries/turkey.js';
import { mexico } from './countries/mexico.js';

import { sites, distance } from './sites.js';
import { landmarks } from './landmarks.js';
import { trimCaps } from './surfaces.js';
import { quarters } from './quarters.js';
export const BUILDERS = [china, france, italy, peru, switzerland, greece, turkey, mexico].map(
  (build, i) => (ctx, world) => {
    // Reserve the new sites before scattering vegetation. Keep the seed stream stable.
    const local = Object.create(ctx);
    const pending = [];
    local.add = function (set, x, y, z, ...rest) {
      if (sites[i].some((site) => distance(x, z, site) < 6)) {
        if (rest[4] == null) ctx.rng();
        return;
      }
      if (i === 5) return ctx.add(set, x, y, z, ...rest);
      rest[4] ??= ctx.rng();
      pending.push([set, x, y, z, ...rest]);
    };
    build(local, world);
    landmarks[i](ctx);
    const free = quarters(ctx);
    for (const args of pending) if (free(args[1], args[3])) ctx.add(...args);
    trimCaps(ctx);
  },
);
