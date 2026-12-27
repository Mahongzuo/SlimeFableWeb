// node --import tsx scripts/qa-living-homes-planets.mjs
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { PlanetSurface, Walker, planets, align } from '../src/star/world.ts';
import { grading } from '../src/star/grading.ts';
import { landmarks, space, readStars } from '../src/star/settlement.ts';
import { houseDefault, houseId } from '../src/home/houses/design.ts';
import { planetRooms } from '../src/home/houses/planet.ts';
import { freshLife } from '../src/life/state.ts';

const results = [];
for (const p of planets) {
  const g = new PlanetSurface(p),
    sites = landmarks(g);
  const house = {
    design: {
      ...houseDefault(results.length % 6),
      width: 7,
      depth: 7,
      floors: 2,
      porch: false,
      partition: 0,draft:{version:1,levels:{0:{rooms:[],walls:[],changes:{},blank:true,paint:2}}},
      height: 3,
    },
    items: [],
  };
  const r = Math.hypot(3.5, 3.5),
    n = new Vector3();
  let found = false;
  for (let i = 0; i < 4500; i++) {
    n.setFromSphericalCoords(1, Math.acos(1 - (2 * (i + 0.5)) / 4500), i * 2.4);
    if (r <= g.r * 0.31 && space(g, n, r, sites)) {
      found = true;
      break;
    }
  }
  assert.ok(found, p.id);
  const site = {
    id: 'test',
    asset: houseId,
    name: '自建住宅',
    kind: '建筑',
    width: 7,
    depth: 7,
    r,
    n: n.toArray(),
    house,
    paid: 0,
  };
  const life = freshLife();
  life.stars = { [p.id]: { built: [site], undo:[site],redo:[site],plans:[{id:"house",name:"test",sites:[site]}] } };
  const reloaded = JSON.parse(JSON.stringify(life));
  readStars(reloaded);
  const stored = reloaded.stars[p.id].built[0];
  assert.deepEqual(stored.house, house);for(const t of [reloaded.stars[p.id].undo,reloaded.stars[p.id].redo,reloaded.stars[p.id].plans[0].sites])assert.deepEqual(t[0].house,house);
  g.grade = grading(g, [stored]).sample;
  const q = align(n),
    base = g.height(n),
    origin = g.point(n, base),
    inv = q.clone().invert();
  g.rooms = planetRooms(stored.house, n, q, base, g.r);
  const w = new Walker(g),
    pos = () => g.point(w.n, w.alt).sub(origin).applyQuaternion(inv);
  w.reset(new Vector3(0, 0, 4.25).applyQuaternion(q).add(origin).normalize());
  const path = [];
  for (const [x, z] of [
    [0, 2],
    [0, 0.6],
    [-2.61, 0.6],
    [-2.61, -2.65],
    [-1.15, -2.65],
    [-1.15, 1],
    [-1.15, -2.65],
    [-2.61, -2.65],
    [-2.61, 0.6],
    [0, 0.6],
    [0, 4.14],
  ]) {
    for (let i = 0; i < 235; i++) {
      const foot = pos(),
        delta = new Vector3(x - foot.x, 0, z - foot.z).applyQuaternion(q).applyQuaternion(w.q.clone().invert());
      if (delta.length() < 0.04) break;
      delta.normalize();
      w.step(0.016, delta.x, delta.z, false, false, false, false);
    }
    for (let i = 0; i < 18; i++) w.step(0.016, 0, 0, false, false, false, false);
    path.push(
      pos()
        .toArray()
        .map((a) => +a.toFixed(2)),
    );
  }
  const ok = Math.abs(path[5][1] - 3.23) < 0.12 && path.at(-1)[2] > 4;
  results.push({ planet: p.id, n: site.n, path, ok });
  if (!ok) console.log('problem', p.id, path);
}
writeFileSync('qa/evidence/living-homes/planets.json', JSON.stringify(results, null, 2));
console.log('round trips', results.filter((t) => t.ok).length, results.length);
assert.ok(results.length === 30 && results.every((t) => t.ok));
