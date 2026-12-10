import { shoreLife } from './waterfront.js';
import { palaceModels } from './palace.js';
import { prototypes } from './blocks.js';
import { streets } from './streets.js';
import { background } from './districts.js';
import { pi } from './kit.js';
import { beijing, nanjing, jinan, hangzhou } from './heritage.js';
import { huangpu, guangzhou, chongqing, shenzhenBay, cycle } from './modern.js';
import { secret } from './underground.js';
import { shore } from './terrain.js';
export const BUILDERS = [beijing, huangpu, guangzhou, nanjing, jinan, hangzhou, chongqing, shenzhenBay].map(
  (build, i) => (c, w) => {
    const surface = (x0, x1, z0, z1) =>
      w.water.area(i, ['green', 'nile', 'harbour', 'green', 'clear', 'green', 'river', 'sea'][i], {
        x0,
        x1,
        z0,
        z1,
        step: !i && z0 === -100 ? 2 : i === 4 ? 4 : 8,
        level: 0,
        inside: (x, z) => c.h(x, z) < 1.6,
        shore: (x, z) => Math.max(0, -shore(i, x, z)),
        flow: () => [i === 6 ? 0.8 : 0, i === 1 || i === 2 ? 0.5 : 0],
      });
    if (!i) {
      surface(24, 990, -924, 924);
      surface(1050, 2204, -924, 924);
      surface(990, 1050, -924, -100);
      surface(990, 1050, 100, 924);
      surface(990, 1050, -100, 100);
    } else if (i === 4) {
      surface(24, 1140, -924, 924);
      surface(1220, 2204, -924, 924);
      surface(1140, 1220, -924, -40);
      surface(1140, 1220, 40, 924);
    } else surface(24, 2205, -925, 925);
    if (!i) {
      prototypes(w);
      palaceModels(w);
    }
    build(c);
    if (!i)
      cycle(c, [
        [1450, 416],
        [1680, 416],
      ]);
    streets[i](c);
    shoreLife(c);
    background(c);
    secret(c);
    for (let j = 0; j < 28; j++)
      w.life.custom(
        c,
        'b',
        i === 0 ? 'pigeon' : i === 4 || i === 5 ? 'egret' : 'gull',
        (t, o) => {
          let a = t * 0.07 + j;
          o.x = 1420 + 135 * Math.cos(a) + j * 2;
          o.z = 100 * Math.sin(a) + j * 3;
          o.y = (i === 6 ? 182 : 56) + j * 0.92 + 2 * Math.sin(a * 3);
          o.yaw = -a - pi / 2;
        },
        { scale: 1.08 },
      );
  },
);
