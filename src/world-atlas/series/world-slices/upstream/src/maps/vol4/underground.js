import {
  P,
  T,
  M,
  paint,
  box,
  cyl,
  rod,
  white,
  wood,
  stone,
  shade,
  slate,
  red,
  brick,
  clay,
  ivory,
  glass,
  iron,
  jade,
  blue,
  ruby,
  sky,
  gold,
  thatch,
  hipRoof,
  gableRoof,
  arcade,
  ball,
  ring,
  spin,
  vault,
  move,
  panes,
  profile,
  spire,
  pool,
  pergola,
  bloom,
  cafe,
  hall,
  fountain,
  light,
  basalt,
  steel,
  teal,
  water,
  pave,
  lawn,
  barrel,
  crate,
  column,
  bench,
  chair,
  table,
  umbrella,
  sin,
  cos,
  abs,
  max,
  min,
  hypot,
} from './kit.js';
import { stall, mill } from '../../world/countries/common.js';

import { cavityFrame, caveShell, roomShell, chamberLamp } from '../../world/countries/common.js';
export function secret(c) {
  let i = c.i,
    f = cavityFrame(i),
    g = c.geo(f.px, f.pz),
    r = c.rng,
    ice = paint('#53bffa', M.ICE, 0.34),
    glow = paint('#3fdfff', M.LAMP, 4);
  function moving(fn, anim) {
    let m = move(c, ...f.pt(0, 0, 10), fn, (t, m) => {
      let [u, v, d] = anim(t);
      m.position.set(...f.pt(u, v, d));
    });
    m.rotation.y = f.yaw;
  }
  f.run(g, () => {
    if (!f.kind) {
      roomShell(g, f, { floor: shade, wall: i === 4 ? steel : i === 0 ? brick : clay });
      arcade(g, i === 4 ? steel : stone, 0, -10, -14, 5, 8, 15, 1);
      if (i === 2) {
        pool(g, 0, -9.4, -9, 35, 6);
        for (let x of [-13, 0, 13]) {
          cyl(g, clay, x, 2, -9, 2, 8);
          cyl(g, water, x, -9, -9, 0.19, 11);
        }
      } else {
        box(g, stone, 0, -10, -14, 42, 1.1, 12);
        for (let z of [-4, -6]) box(g, iron, 0, -10, z, 42, 0.39, 0.11);
        for (let j = -3; j <= 3; j++) {
          box(g, i === 4 ? ice : blue, j * 6, -6, -20, 5, 6, 0.31);
          if (i === 4)
            for (let k = 0; k < 9; k++)
              ball(g, k % 2 ? gold : teal, j * 6 + r() * 4 - 2, r() * 5 - 5, -19, 0.24, 0.1, 0.07);
          else {
            ball(g, ruby, j * 6, -2, -19, 1.7, 1.7, 0.1);
            ball(g, white, j * 6, -2, -18.83, 1.18, 1.18, 0.09);
            box(g, blue, j * 6, -2.3, -18.71, 4, 0.6, 0.1);
          }
        }
        moving(
          (g) => {
            for (let j = -1; j <= 1; j++) {
              let x = j * 11;
              box(g, i === 4 ? sky : white, x, -9.5, 0, 10.84, 3.47, 3);
              box(g, i === 4 ? gold : ruby, x, -9, 1.53, 10.81, 0.42, 0.09);
              for (let k = -3; k <= 3; k++)
                box(g, k % 3 ? light : glass, x + k * 1.44, -8.32, 1.56, 1.13, 1.35, 0.09);
            }
          },
          (t) => [33 * sin(t * 0.23), 0, 5],
        );
      }
    } else {
      // Leave room for the displaced cut face in front of the bright ice collar.
      g.at(0, 0, i === 3 ? -1.65 : 0, 0, () =>
        caveShell(g, f, i === 3 ? ice : i === 1 ? stone : basalt, { seed: 10 + i }),
      );
      box(g, i === 3 ? ice : water, 0, -6.72, -10, 39, 0.18, 19);
      if (i === 1) arcade(g, stone, 0, -7, -13, 3, 9, 9, 2);
      for (let j = 0; j < (i === 7 ? 2600 : 135); j++) {
        let x = (r() - 0.5) * 35,
          z = -r() * 16 - 1,
          y = 8.1 - 0.012 * x * x + 0.63 * sin(z);
        if (i === 7) ball(g, glow, x, y - r() * 2, z, 0.027 + r() * 0.057, 0.06, 0.048, 4);
        else cyl(g, i === 3 ? ice : i === 6 ? basalt : shade, x, y - r() * 5, z, 0.04, 7, 7, 0.25 + r() * 1.23);
      }
      if (i === 5)
        move(
          c,
          ...f.pt(0, -6.49, 10),
          (g) => box(g, teal, 0, 0, 0, 35, 0.1, 16),
          (t, m) => {
            m.rotation.y = f.yaw;
            m.position.y = f.y - 6.49 + 0.17 * sin(t * 0.26);
          },
        );
      if (i === 3 || i === 5)
        for (let j = 0; j < 14; j++)
          rod(g, i === 3 ? ice : teal, [9 + j * 0.25, 6, -14], [8 + j * 0.25, -6.5, -9], 0.21);
      if (i === 6)
        for (let j = -18; j < 18; j++) {
          let h = 3 + r() * 7;
          cyl(g, basalt, j, -7, -15, 0.83, h, 6);
          rod(g, light, [j, -7, -14.15], [j + 0.24, h - 7, -14.15], 0.053);
        }
      if (i === 7 || i === 5)
        moving(
          (g) => {
            ball(g, wood, 0, -6.41, 0, 3.2, 0.53, 0.92);
            for (let j = -2; j <= 2; j++) {
              box(g, ruby, j, -6.17, 0, 0.45, 0.55, 0.35);
              ball(g, stone, j, -5.47, 0, 0.17);
            }
          },
          (t) => [10 * sin(t * 0.17), 0.09 * sin(t), 7],
        );
    }
    for (let x of [-14, -5, 5, 14]) {
      if (i !== 7) ball(g, light, x, 1, -10, 0.16);
      chamberLamp(c, f, x, -2, 8, i === 7 || i === 3 ? [0.19, 0.63, 1] : [1, 0.53, 0.23], 18, 3);
    }
  });
}
