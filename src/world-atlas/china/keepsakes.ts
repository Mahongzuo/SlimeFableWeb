import type { ShadowCity } from './city';
import { offset, distance } from './layout';
import type { Vec } from '../../slime/types';
import { tr } from '../core/catalog';

// Each solved incident leaves one small, persistent scene where the player resolved it.
// Reconstructed from the story flags on district entry, with no extra save slots.
export class Keepsakes {
  private scenes: any[] = [];
  private colors = ['#f75f53', '#edb73d', '#ffadba'];
  private toneAt = 0;
  private note = 0;
  constructor(private c: ShadowCity) {}
  private anchor(n: number): Vec {
    const { routes, page, i } = this.c;
    const reverse = page.choice === 1 && ((i === 3 && n === 1) || (i === 5 && n === 0));
    return offset(routes[n][reverse ? 1 : 2], i === 4 ? 0 : 1.4, i === 4 ? -0.15 : 0, 0);
  }
  private make(n: number) {
    const c = this.c,
      i = c.i,
      red = '#d33b2a',
      ink = '#432c36',
      paper = '#fff2ca',
      gold = '#ffae34',
      jade = '#407d73';
    return c.art.model(this.anchor(n), (q) => {
      const b = q.part.bind(q, 'box'),
        r = q.part.bind(q, 'round'),
        p = q.part.bind(q, 'pot');
      const light = (x, y, z, w, h, d, col) => r(x, y, z, w, h, d, col, 0, 0, 0, q.lamps);
      const stand = () => {
        b(0, 0.68, 0, 1.76, 0.1, 0.72, ink);
        for (const f of [-1, 1]) b(0.69 * f, 0.31, 0, 0.11, 0.62, 0.54, ink);
      };
      switch (i * 2 + n) {
        case 0:
          r(0, 0.16, 0, 1.24, 0.32, 0.78, red);
          r(-0.59, 0.19, 0.21, 0.44, 0.25, 0.29, red);
          for (let k = -1; k <= 1; k++) {
            r(0.32 * k, 0.35, 0, 0.32, 0.32, 0.36, k ? gold : paper);
            for (const f of [-1, 1]) {
              q.part('cone', k * 0.32 + f * 0.094, 0.51, 0, 0.14, 0.16, 0.15, k ? gold : paper);
              b(k * 0.32 + f * 0.07, 0.34, 0.17, 0.056, 0.016, 0.02, ink);
            }
          }
          break;
        case 1:
        case 2:
          stand();
          for (let k = -3; k <= 3; k++) p(k * 0.21, 1.08, 0, 0.148, 0.64 + 0.09 * k, 0.148, k % 2 ? gold : jade);
          if (i === 1) {
            p(0, 1.68, 0, 0.67, 0.055, 0.67, ink);
            q.part('cone', 0.32, 1.94, 0, 0.59, 0.65, 0.59, gold, 0, 0, 0.84);
          }
          break;
        case 3:
          stand();
          for (let k = -1; k <= 1; k++) {
            b(k * 0.55, 1.16, 0, 0.49, 0.81, 0.08, paper);
            b(k * 0.55, 1.18, 0.048, 0.414, 0.61, 0.025, jade);
            for (let f = 0; f < 4; f++)
              b(
                k * 0.55 - 0.14 + f * 0.095,
                1.05,
                0.076,
                0.076,
                0.17 + 0.32 * Math.abs(Math.cos(f * 2 + k)),
                0.04,
                ink,
              );
            light(k * 0.55 + 0.08, 1.39, 0.083, 0.12, 0.12, 0.04, gold);
          }
          break;
        case 4:
          stand();
          r(0, 1.22, 0, 1.26, 0.96, 0.7, red);
          for (const f of [-1, 1]) {
            r(f * 0.38, 1.32, 0.28, 0.46, 0.44, 0.28, paper);
            r(f * 0.38, 1.32, 0.41, 0.24, 0.25, 0.08, ink);
            r(f * 0.57, 1.59, 0, 0.4, 0.24, 0.34, gold);
          }
          for (let k = 0; k < 5; k++) b(0, 1.61, 0.35, 0.045, 0.35, 0.05, gold, 0, 0, k * 0.63);
          break;
        case 5:
          for (let k = 0; k < 3; k++) {
            const x = (k - 1) * 0.54,
              y = 0.66 + k * 0.37;
            p(x, 0.2, 0, 0.5, 0.4, 0.48, red);
            p(x, 0.42 + y / 2, 0, 0.044, y, 0.044, jade);
            for (let j = 0; j < 6; j++)
              r(
                x + 0.16 * Math.cos(j * 1.047),
                0.42 + y + 0.16 * Math.sin(j * 1.047),
                0,
                0.19,
                0.19,
                0.12,
                this.colors[(k + c.page.choice) % 3],
              );
            light(x, 0.42 + y, 0.04, 0.19, 0.19, 0.17, gold);
          }
          break;
        case 6:
          b(0, 1.41, 0, 2.16, 1.99, 0.11, paper);
          for (const f of [-1, 1]) b(f * 1.13, 1.26, 0, 0.1, 2.52, 0.16, ink);
          light(0, 1.55, -0.078, 1.42, 1.42, 0.03, gold);
          for (let k = 0; k < 8; k++)
            r(
              0.49 * Math.sin(k * 0.785),
              1.55 + 0.49 * Math.cos(k * 0.785),
              -0.12,
              0.19,
              0.63,
              0.04,
              red,
              0,
              0,
              -k * 0.785,
            );
          break;
        case 7:
          for (const f of [-1, 1]) {
            light(f * 0.45, 1.52, 0, 0.85, 1, 0.83, f < 0 ? gold : red);
            p(f * 0.45, 0.56, 0, 0.055, 1.08, 0.055, ink);
            p(f * 0.45, 2, 0, 0.36, 0.09, 0.36, ink);
          }
          break;
        case 8:
        case 9:
          for (let j = 0; j < 9; j++) {
            const a = (j * Math.PI * 2) / 9,
              x = 1.96 * Math.cos(a),
              z = 1.96 * Math.sin(a);
            r(x, 0, z, 0.18, 0.23, 0.6, j % 2 ? red : gold, 0, -a);
            q.part(
              'cone',
              x + 0.31 * Math.sin(a),
              0,
              z - 0.31 * Math.cos(a),
              0.32,
              0.29,
              0.16,
              gold,
              Math.PI / 2,
              -a,
            );
          }
          break;
        case 10:
        case 11:
          stand();
          p(0, 0.96, 0, 0.67, 0.45, 0.67, jade);
          for (let k = 0; k < 7; k++)
            r(
              0.27 * Math.cos(k),
              1.37,
              0.27 * Math.sin(k),
              0.22,
              0.71,
              0.13,
              k % 2 ? jade : '#96af42',
              0.71 * Math.sin(k),
              0,
              -0.71 * Math.cos(k),
            );
          if (!n) {
            q.part('cone', 0, 2.25, 0, 2.06, 0.46, 2.06, c.page.choice ? jade : red);
            p(0, 1.7, 0, 0.042, 1.1, 0.042, ink);
          }
          break;
        case 12:
        case 13:
          stand();
          p(0, 0.91, 0, 1.1, 0.36, 1.1, red);
          for (let k = 0; k < 9; k++)
            light(0.33 * Math.cos(k), 1.12, 0.33 * Math.sin(k), 0.15, 0.12, 0.17, k % 2 ? gold : jade);
          if (n) b(-0.76, 0.61, 0, 0.26, 1.13, 0.41, red);
          break;
        case 14:
        case 15:
          stand();
          if (!n) {
            for (const f of [-1, 1]) b(0.37 * f, 1.31, 0, 0.77, 0.06, 1.04, paper, 0.32, 0.52 * f, 0.26 * f);
          } else
            for (let k = -2; k <= 2; k++) {
              const h = 1.4 - 0.45 * Math.abs(k);
              b(k * 0.3, 0.73 + h / 2, 0, 0.26, h, 0.36, k % 2 ? jade : ink);
              for (let j = 0.86; j < h + 0.7; j += 0.21) light(k * 0.3, j, 0.191, 0.15, 0.07, 0.03, gold);
            }
          break;
      }
    });
  }
  tick() {
    const { page, i, h } = this.c,
      { s, time } = h.a;
    for (const n of [0, 1]) {
      if (page.side[n] !== 3) continue;
      const pos = this.anchor(n);
      const o = (this.scenes[n] ??= this.make(n));
      const d = distance(s.position, pos);
      o.visible = d < 48;
      if (!o.visible) continue;
      if (i === 4) {
        o.rotation.y = -time * 0.7;
        o.position.y = pos[1] - 0.31 + 0.18 * Math.sin(time * 2);
      }
      if (i === 7 || (i === 1 && n === 0)) o.rotation.y = Math.sin(time) * 0.47;
      if (i === 3 && n === 1) o.position.y = pos[1] + 0.14 + 0.14 * Math.sin(time * 2);
      if (((i === 0 && n === 1) || (i === 1 && n === 0)) && d < 4 && time > this.toneAt) {
        const notes = [392, 494, 587, 659, 784, 659, 587, 494];
        this.c.chime(notes[this.note++ % 8], 0.46);
        this.toneAt = time + (this.note % 8 === 0 ? 3 : 0.37);
      }
    }
  }
}
export function ending(i: number, n: number, choice: number, normal: string) {
  if (choice === 1) {
    if (i === 5 && !n)
      return tr(
        '茶农送来一筐新茶。画师没等到伞，却画下了雨。',
        'Fresh tea arrived. The painter missed the umbrella but caught the rain.',
      );
    if (i === 3 && n === 1)
      return tr('两盏灯留在城楼，一直望到河流尽头。', 'The pair stayed on the tower, watching the river.');
  }
  return normal;
}
