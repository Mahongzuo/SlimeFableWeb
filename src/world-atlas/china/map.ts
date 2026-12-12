import { tr } from '../core/catalog';
import { say } from './stories';
import type { ShadowCity } from './city';
import { distance, offset } from './layout';
import type { Vec } from '../../slime/types';

// Local walk graph uses the same streamed ground and wall queries as the character.
export function pathTo(world: any, p: Vec, q: Vec): Vec[] {
  const points: Vec[] = [p],
    parent = [-1],
    seen = new Set<number>([0]),
    todo = [0];
  let best = 0;
  for (let n = 0; n < todo.length && n < 420; n++) {
    const id = todo[n],
      u = points[id];
    if (distance(u, q) < distance(points[best], q)) best = id;
    if (distance(u, q) < 1.48) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = u[0] + dx,
        z = u[2] + dz,
        key = Math.round(x - p[0]) * 100 + Math.round(z - p[2]);
      if (seen.has(key)) continue;
      const y = world.support(x, z, u[1] + 0.52);
      if (
        y == null ||
        Math.abs(y - u[1]) > 0.8 ||
        world.cast([u[0], u[1] + 0.84, u[2]], [x, y + 0.84, z], 0.23, true)
      )
        continue;
      seen.add(key);
      todo.push(points.length);
      parent.push(id);
      points.push([x, y, z]);
    }
  }
  const trail: Vec[] = [];
  for (let k = best; k > 0; k = parent[k]) trail.unshift(points[k]);
  return trail;
}
// The one-metre street graph cannot sample all 47 cm treads. Connect both
// doors to the first step, then walk the actual stair centreline to the roof.
export function stairTrail(world: any, p: Vec, q: Vec, rooms: Vec[]): Vec[] {
  const site = rooms.find(
    ([x, y, z]) => Math.abs(x - q[0]) < 5.1 && Math.abs(z - q[2]) < 4.1 && Math.abs(y + 4.04 - q[1]) < 0.2,
  );
  if (!site || p[1] >= site[1] + 3.89) return [];
  const x = p[0] - site[0],
    z = p[2] - site[2];
  const treads = Array.from({ length: 16 }, (_, n) => offset(site, 6.28, (4.04 * (n + 1)) / 16, 4.18 - 0.47 * n));
  const start = offset(site, 6.28, 0, 4.8);
  const line = x > 5.27 && x < 7.4 && z < 4.62 && z >= -3.92 && p[1] > site[1] + 0.1;
  const approach = line ? [] : pathTo(world, p, start);
  if (!line && distance(approach.at(-1) ?? p, start) > 1.65) return approach;
  return [...approach, ...treads.filter((v) => !line || v[2] < p[2] - 0.1), offset(site, 4.84, 4.04, -3.35), q];
}
export class StreetMap {
  next?: Vec;
  trail: Vec[] = [];
  last = -1;
  from: Vec = [0, 0, 0];
  end: Vec = [0, 0, 0];
  zoom = 1;
  layer = -1;
  constructor(public c: ShadowCity) {}
  tick() {
    const { h, target } = this.c,
      { s, time } = h.a,
      p = s.position;
    if (time - this.last < 0.58) return;
    this.last = time;
    if (distance(this.from, p) < 1.35 && distance(target, this.end) < 0.5) return;
    this.from = [...p];
    this.end = [...target];
    const d = distance(p, target);
    this.trail = d < 26 && d > 2 && !s.swimming ? stairTrail(s.world, p, target, this.c.rooms) : [];
    if (!this.trail.length && d < 26 && d > 2 && Math.abs(p[1] - target[1]) < 2 && !s.swimming)
      this.trail = pathTo(s.world, p, target);
    this.next = this.trail.find((v) => distance(v, p) > 0.82) ?? this.trail[0];
  }
  travel(focus: number) {
    const c = this.c,
      { h, rooms } = c,
      { a } = h;
    if (a.loading || a.game.forms.busy || h.builder.active) return;
    a.book.close();
    a.flight(false);
    h.city?.suspend();
    c.suspend();
    c.focus = focus;
    const q =
      focus === -1
        ? c.start
        : focus === 2
          ? c.granny
          : focus >= 3
            ? rooms[focus - 3]
            : c.page.side[focus] === 3
              ? c.routes[focus][c.page.choice === 1 && ((c.i === 5 && !focus) || (c.i === 3 && focus === 1)) ? 1 : 2]
              : c.routes[focus][0];
    if (focus === 0 || focus === 1) if (c.page.side[focus] === 3) c.focus = -1;
    const v = focus >= 3 ? offset(q, 0, 0.12, 5.02) : offset(q, 0, 0.14, 0);
    if (c.i === 3 && focus === 0 && !c.page.side[0]) v[2] += 1.55;
    if (focus === -1 && c.i === 0) v[0] += 1.7;
    if (focus === 2) v[0] += 1.12;
    a.s.yaw = 0;
    a.s.pitch = 0.16;
    a.s.arm = 6;
    a.move(v);
    a.flash();
  }
  mount(el: HTMLElement) {
    const c = this.c,
      { h, book, rooms } = c,
      { a, t } = h;
    const box = document.createElement('section');
    box.className = 'paper-map';
    el.append(box);
    const title = document.createElement('strong');
    title.textContent = say(book.title) + tr(' · 街区接驳', ' · Street shuttle');
    box.append(title);
    const make = (name: string, fn: () => void, host = box) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.onclick = fn;
      host.append(b);
      return b;
    };
    const row = document.createElement('div');
    box.append(row);
    const target = (name: string, id: number) => make(name, () => this.travel(id), row);
    target('✦ ' + say(book.main), -1);
    book.sides.forEach((v, n) => target((c.page.side[n] === 3 ? '✓ ' : '◇ ') + say(v[0]), n));
    rooms.forEach((r, n) => target('⌂ ' + say(book.rooms[n]), n + 3));
    target('◉ ' + tr('借影人', 'Artist'), 2);
    const canvas = document.createElement('canvas');
    canvas.width = 700;
    canvas.height = 340;
    box.append(canvas);
    const nav = document.createElement('div');
    box.append(nav);
    const draw = () => {
      const g = canvas.getContext('2d')!,
        step = 1 / this.zoom,
        p = this.layer < 0 ? a.s.position : rooms[this.layer];
      const x = (u: number) => 350 + ((u - p[2]) * 5) / step,
        y = (v: number) => 170 - ((v - p[0]) * 5) / step;
      const grid = [
        [132, 74],
        [140, 116],
        [124, 108],
        [112, 68],
        [97, 78],
        [91, 74],
        [103, 84],
        [155, 132],
      ][c.i];
      for (let k = -70; k < 70; k++)
        for (let j = -34; j < 34; j++) {
          const u = p[0] - j * step,
            v = p[2] + k * step,
            H = t.height(u, v),
            w = t.water(u, v);
          const lane =
            c.i === 3
              ? 29 * Math.sin(u / 154) + 16 * Math.sin(u / 84)
              : c.i === 4
                ? 45 * Math.sin(u / 192) - 18 * Math.sin(u / 121)
                : c.i === 5
                  ? 29 * Math.sin(u / 139)
                  : c.i === 6
                    ? 31 * Math.sin(u / 150)
                    : 0;
          const drift =
            c.i === 1
              ? 75 * Math.sin(v / 240)
              : c.i === 2
                ? 25 * Math.sin(v / 180)
                : c.i === 7
                  ? 22 * Math.sin(v / 219)
                  : 0;
          const road = [u - drift, v - lane].some((v, k) => Math.abs(v - grid[k] * Math.round(v / grid[k])) < 4);
          g.fillStyle =
            w != null && w > H ? '#65a3af' : road ? '#f6dfb3' : Math.abs(H - p[1]) > 9 ? '#99a590' : '#c8cda8';
          g.fillRect(350 + k * 5, 170 + j * 5, 5, 5);
        }
      g.fillStyle = '#92765a88';
      for (const b of t.stage.world.colliders[c.i]) {
        const dx = b.hw || b.r,
          dz = b.hd || b.r;
        g.fillRect(x(b.z - dz), y(b.x + dx), (10 * dz) / step, (10 * dx) / step);
      }
      for (const b of t.activity) {
        if (c.i === 6 && this.layer >= 0 && Math.abs(b.max[1] - p[1]) > 17) continue;
        g.fillStyle = b.name?.includes('stair') ? '#b87432' : '#614632b0';
        g.fillRect(x(b.min[2]), y(b.max[0]), ((b.max[2] - b.min[2]) * 5) / step, ((b.max[0] - b.min[0]) * 5) / step);
      }
      g.strokeStyle = '#007c70';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x(a.s.position[2]), y(a.s.position[0]));
      for (const q of this.trail) g.lineTo(x(q[2]), y(q[0]));
      g.stroke();
      const label = (q: Vec, text: string, col: string) => {
        if (c.i === 6 && this.layer >= 0 && Math.abs(q[1] - p[1]) > 17) return;
        const u = x(q[2]),
          v = y(q[0]);
        g.font = 'bold 20px system-ui';
        g.lineWidth = 4;
        g.strokeStyle = '#fff5d7';
        g.strokeText(text, u, v);
        g.fillStyle = col;
        g.fillText(text, u, v);
      };
      rooms.forEach((q, n) => {
        label(offset(q, 0, 0, 5), '⌂ ' + say(book.rooms[n]), '#4d3123');
        if (this.zoom > 1) label(offset(q, 6, 0, -3), '⇧', '#91471a');
      });
      label(c.start, [1, 3, 5].includes(c.i) ? '⚓' : '✦', '#ae3820');
      if (c.i === 6) label(c.events[2], '↕ ' + tr('升降梯', 'Lift'), '#783b16');
      if (this.zoom > 1) {
        c.routes.forEach((r, n) => label(r[0], '✧ ' + say(book.sides[n][0]), '#953946'));
        if (c.i === 1 || c.i === 3) label(c.main.boat.position.toArray(), '⛵', '#1d5676');
      }
      label(a.s.position, '●', '#185481');
      label(c.target, '◇', '#b7431d');
    };
    make(
      '−',
      () => {
        this.zoom = Math.max(0.25, this.zoom / 2);
        draw();
      },
      nav,
    );
    make(
      '+',
      () => {
        this.zoom = Math.min(4, this.zoom * 2);
        draw();
      },
      nav,
    );
    if (c.i === 6)
      [tr('随身', 'Follow'), tr('上层', 'Upper'), tr('江岸', 'River'), tr('夹层', 'Middle')].forEach((n, j) =>
        make(
          n,
          () => {
            this.layer = j - 1;
            draw();
          },
          nav,
        ),
      );
    make(
      tr('追踪主线', 'Track story'),
      () => {
        c.focus = -1;
        a.book.close();
      },
      nav,
    );
    draw();
  }
}
