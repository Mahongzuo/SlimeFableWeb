import { inside, radius, id, type Region } from '../core/catalog';
import type { Terrain } from '../collision/terrain';
const cache = new WeakMap<Terrain, HTMLCanvasElement>();
function relief(t: Terrain) {
  let c = cache.get(t);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 300;
  const g = c.getContext('2d')!,
    d = radius(t.r.n) / 300;
  g.fillStyle = '#183e4e';
  g.fillRect(0, 0, 300, 300);
  for (let j = 0; j < 300; j++)
    for (let i = 0; i < 300; i++) {
      const x = (300 - j) * d,
        z = (i - 150) * d;
      if (!inside(t.r, x, z)) continue;
      const y = t.height(x, z),
        s = Math.max(-20, Math.min(20, (t.height(x + d, z + d) - y) * 1.8));
      g.fillStyle =
        (t.water(x, z) ?? -Infinity) > y
          ? '#58a8c1'
          : 'hsl(' + Math.max(34, 102 - y * 0.28) + ' 25% ' + (54 + Math.min(18, y * 0.065) + s) + '%)';
      g.fillRect(i, j, 1, 1);
    }
  g.fillStyle = '#efdbad99';
  for (const b of t.stage.world.colliders[t.r.i])
    g.fillRect(
      150 + (b.z - (b.hd || b.r)) / d,
      300 - (b.x + (b.hw || b.r)) / d,
      Math.max(1, (2 * (b.hd || b.r)) / d),
      Math.max(1, (2 * (b.hw || b.r)) / d),
    );
  cache.set(t, c);
  return c;
}
export function chart(
  c: HTMLCanvasElement,
  r: Region,
  t: Terrain | undefined,
  player: number[] | undefined,
  lit: string[],
  selected: string,
  mini = false,
) {
  const g = c.getContext('2d')!,
    w = c.width,
    R = radius(r.n),
    scale = mini ? w / 360 : (w * 0.86) / R;
  const ox = w / 2 - (mini && player ? player[2] * scale : 0),
    oy = mini && player ? w / 2 + player[0] * scale : w * 0.94;
  g.fillStyle = '#153a49';
  g.fillRect(0, 0, w, w);
  if (t) g.drawImage(relief(t), ox - R * 0.5 * scale, oy - R * scale, R * scale, R * scale);
  else {
    g.fillStyle = '#477574';
    g.beginPath();
    g.moveTo(ox, oy);
    g.arc(ox, oy, R * scale, -Math.PI * 0.625, -Math.PI * 0.375);
    g.fill();
  }
  const hits: { key: string; x: number; y: number }[] = [];
  for (const p of [...r.points].reverse()) {
    const s = t?.sites.find((a) => a.p === p) ?? p,
      x = ox + s.z * scale,
      y = oy - s.x * scale,
      k = id(r, p);
    hits.push({ key: p.key, x, y });
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    const a = p.kind === 'main' ? 10 : p.kind === 'poi' ? 3 : 6;
    g.fillStyle =
      p.kind === 'main' ? '#ffd079' : p.kind === 'poi' ? '#fffbdd' : lit.includes(k) ? '#60fff4' : '#415263';
    g.strokeStyle = '#f8edd1';
    g.lineWidth = 2;
    g.fillRect(-a, -a, 2 * a, 2 * a);
    g.strokeRect(-a, -a, 2 * a, 2 * a);
    if (k === selected) {
      g.beginPath();
      g.arc(0, 0, 17, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  if (t)
    for (const b of t.extra) {
      g.fillStyle = '#e48442';
      g.fillRect(ox + (b.min[2] + b.max[2]) * 0.5 * scale - 2, oy - (b.min[0] + b.max[0]) * 0.5 * scale - 2, 5, 5);
    }
  if (player) {
    g.fillStyle = '#ff7055';
    g.beginPath();
    g.arc(ox + player[2] * scale, oy - player[0] * scale, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'white';
    g.lineWidth = 2;
    g.stroke();
  }
  return hits;
}
