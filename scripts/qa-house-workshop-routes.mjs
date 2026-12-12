// node --import tsx scripts/qa-house-workshop-routes.mjs
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { layout, houseDefault, variant } from '../src/home/houses/design.ts';

// Conservative planar route check, independent of character integration tests.
// Use the stair approaches on each floor, leaving the flights to the step tests.
const summary = [];
for (let style = 0; style < 6; style++) {
  let floors = 0;
  for (let i = 1; i <= 100; i++) {
    const d = variant({ ...houseDefault(style), width: 16, depth: 18, floors: 3 }, 'all', i * 1987);
    const p = layout(d),
      stride = 100;
    for (let l = 0; l < d.floors; l++) {
      floors++;
      const map = new Uint8Array(stride * 110);
      function fill(r, pad, value) {
        const x0 = Math.ceil(50 + 5 * (r.x - r.w / 2 - pad)),
          x1 = Math.floor(50 + 5 * (r.x + r.w / 2 + pad));
        const z0 = Math.ceil(50 + 5 * (r.z - r.d / 2 - pad)),
          z1 = Math.floor(50 + 5 * (r.z + r.d / 2 + pad));
        for (let z = z0; z <= z1; z++) map.fill(value, z * stride + x0, z * stride + x1 + 1);
      }
      const parts = p.parts.filter((t) => t.level === l),
        rooms = p.rooms.filter((t) => t.level === l);
      for (const t of parts) if (t.kind === 'floor' || t.kind === 'deck') fill(t, 0.001, 1);
      for (const t of parts)
        if (['wall', 'partition', 'rail'].includes(t.kind) && t.y < p.rise + l * d.height + 0.81) fill(t, 0.21, 0);
      for (const t of p.holes) if (t.level === l && !t.door) fill(t, 0.21, 0);
      for (const t of p.reserved) fill({ ...t, d: t.d - 1, z: t.z - 0.5 }, 0.02, 0);
      const idx = (x, z) => (Math.round(5 * z) + 50) * stride + 50 + Math.round(x * 5);
      const start = idx(p.entrance, rooms[0].z + rooms[0].d / 2 - 0.68);
      const note = JSON.stringify([style, i, l, d.shape]);
      assert.equal(map[start], 1, note);
      const todo = [start];
      map[start] = 2;
      while (todo.length) {
        const a = todo.pop();
        for (const b of [a + 1, a - 1, a + stride, a - stride])
          if (map[b] === 1) {
            map[b] = 2;
            todo.push(b);
          }
      }
      for (const t of rooms) {
        let ok = false;
        for (let z = t.z - t.d / 2 + 0.5; z < t.z + t.d / 2 - 0.4; z += 0.4)
          if (map[idx(t.x, z)] === 2) {
            ok = true;
            break;
          }
        assert.ok(ok, note + ' wing');
      }
      const approach = -9 + 1.55 + 0.29 * Math.ceil(d.height / 0.44) + 0.56;
      if (l) assert.equal(map[idx(-8 + 2.35, approach)], 2, note + ' down');
      if (l < d.floors - 1) assert.equal(map[idx(-8 + 0.89, approach)], 2, note + ' up');
    }
  }
  summary.push({ style, layouts: 100, floors });
}
console.log(summary);
writeFileSync('qa/evidence/house-workshop/routes.json', JSON.stringify(summary, null, 2));
