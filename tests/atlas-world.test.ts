import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { regions, volumes, id, inside, rebase } from '../src/world-atlas/core/catalog';
import { atlasSave, mergeAtlas } from '../src/world-atlas/persistence/state';
import { freshSave, migrateAndSanitizeSave } from '../src/game/save-codec';
import { createWorld } from '../src/slime/world';
import { EventDispatcher } from 'three';
import { drawBorrowed, releaseBorrowed } from '../src/world-atlas/rendering/borrowed';
import { Terrain } from '../src/world-atlas/collision/terrain';
import { Foundations } from '../src/world-atlas/collision/landscape';

test('guest teardown removes only guest disposal hooks, even after a failed draw', () => {
  const resource=new EventDispatcher<{dispose:{}}>(),host=()=>{},guest=()=>{};
  const original=EventDispatcher.prototype.addEventListener;
  resource.addEventListener('dispose',host);
  const stage={renderer:{render(){
    resource.addEventListener('dispose',host);
    resource.addEventListener('dispose',guest);
    throw new Error('interrupted');
  }}};
  assert.throws(()=>drawBorrowed(stage,null,null),/interrupted/);
  assert.equal(EventDispatcher.prototype.addEventListener,original);
  releaseBorrowed(stage);
  assert.ok(resource.hasEventListener('dispose',host));
  assert.ok(!resource.hasEventListener('dispose',guest));
});
test('atlas registers five discs and forty stable bilingual districts', () => {
  assert.equal(volumes.length, 5);
  assert.equal(regions.length, 40);
  const keys = new Set<string>();
  for (const v of volumes) {
    assert.deepEqual(
      v.regions.map((r) => r.i),
      [0, 1, 2, 3, 4, 5, 6, 7],
    );
    for (const r of v.regions) {
      assert.match(r.id, /^world-slices\/vol0[1-5]\/[a-z0-9-]+$/);
      assert.equal(r.n, v.n);
      assert.equal(r.points.filter((p) => p.kind === 'main').length, 1);
      const count = r.points.filter((p) => p.kind === 'beacon').length;
      assert.ok(count >= 3 && count <= 8);
      assert.equal(r.points[0].kind, 'main');
      for (const p of r.points) {
        assert.ok(p.zh && p.en && Number.isFinite(p.x) && Number.isFinite(p.z));
        assert.ok(!keys.has(id(r, p)));
        keys.add(id(r, p));
        if (p.kind !== 'poi') assert.ok(inside(r, p.x, p.z), id(r, p));
      }
    }
  }
});
test('sector transfer keeps physical position over a full breathing cycle, including wraparound', () => {
  for (let t = 0; t <= 50; t += 0.25)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8,
        off = (65 - 25 * Math.cos((2 * Math.PI * (t - 78)) / 50)) / (2 * Math.sin(Math.PI / 8));
      const q = rebase([1200, 36, 550], i, j, off),
        p = rebase(q, j, i, off);
      assert.ok(Math.hypot(p[0] - 1200, p[1] - 36, p[2] - 550) < 1e-8);
    }
});
test('a legacy save needs no district store and progress merges without moving buildings', () => {
  const old = freshSave();
  delete old.worldAtlas;
  assert.equal(migrateAndSanitizeSave(old).data.worldAtlas, undefined);
  const a = atlasSave({ lit: ['a', 'a'], districts: { [regions[0].id]: 'one' } }),
    b = atlasSave({ lit: ['a', 'b'], districts: { [regions[1].id]: 'two' } });
  const merged = mergeAtlas(a, b);
  assert.deepEqual(merged.lit, ['a', 'b']);
  assert.equal(Object.keys(merged.districts).length, 2);
  assert.deepEqual(migrateAndSanitizeSave({ ...old, worldAtlas: merged }).data.worldAtlas, merged);
});
test('bridge deck, ground below and water remain distinct supports', () => {
  const w = createWorld({
    boxes: [],
    surfaces: [{ min: [-6, -6], max: [6, 6], height: 0 }],
    triangles: [-4, 5, -4, 4, 5, -4, 0, 5, 4],
    fluids: [{ min: [-2, -2], max: [2, 2], level: 1, sink: 0.32 }],
  });
  assert.equal(w.support(0, 0, 5), 5);
  assert.equal(w.support(0, 0, 0, true), 0);
  assert.ok(Math.abs(w.support(0, 0, 1)! - 0.68) < 1e-6);
  assert.ok(w.cast([0, 7, 0], [0, 2, 0]));
});
test('a rooftop edge accepted for support also intercepts a vertical camera ray', () => {
  const w = createWorld({ boxes: [], surfaces: [], triangles: [0,20,0,10,20,0,0,20,10] });
  assert.equal(w.support(5,5.00002,21),20);
  assert.ok(w.cast([5,22,5.00002],[5,19,5.00002],.03,true));
  assert.equal(w.cast([5,22,5.01],[5,19,5.01],.03,true),null);
});
test('Grand Canyon has no artificial floor at minus 100 metres', () => {
  const w = createWorld({
    boxes: [],
    surfaces: [],
    height: { x0: 0, z0: 0, w: 2, h: 2, cell: 1, data: new Float32Array(4).fill(-183) },
  });
  assert.equal(w.support(0.5, 0.5, -182), -183);
});
test('streamed collision samples are centred on the same metre as the visible terrain', () => {
  const r = { ...regions[0], points: [] };
  const world = {
    sets: new Map(),
    ctx: [{ c: 0, s: 1 }],
    wedges: [{ group: { children: [] } }],
    terrain: { height: (_: number, x: number, z: number) => -180 + (x - 1300) + z * 0.5 },
    water: { levelAt: () => undefined },
  };
  const t = new Terrain({ world }, r);
  for (const x of [1300, 1314]) {
    const w = createWorld(t.window([x, -179, 0]));
    assert.equal(w.support(1300.1, 0.1, -179, true), -180);
    assert.equal(w.support(1301.1, 0.1, -179, true), -179);
  }
});
test('demolition restores original height and vegetation samples exactly', () => {
  const t = { heights: new Float32Array(4096 * 4096), grass: new Uint8Array(4096 * 4096) };
  t.grass.fill(120);
  const f = new Foundations(
    { world: { terrain: t, ctx: [{ c: 0, s: 1 }] }, G: { uHeight: { value: {} }, uGrassMask: { value: {} } } },
    regions[0],
  );
  f.apply([{ id: 'test', itemId: 'farm-bed-wood', x: 1000, z: 0, y: 0.23, yaw: 0.5, scale: 1 }]);
  const k = [...f.original.keys()].find((k) => t.heights[k] > 0.225 && t.grass[k] === 0)!;
  assert.equal(t.grass[k], 0);
  f.apply([]);
  assert.equal(t.heights[k], 0);
  assert.equal(t.grass[k], 120);
});
test('offline upstream matches its recorded snapshot and contains both licenses', () => {
  const root = 'src/world-atlas/series/world-slices/upstream/';
  const snap = JSON.parse(readFileSync(root + 'snapshot.json', 'utf8'));
  assert.equal(snap.three, '0.180.0');
  assert.ok(snap.files.LICENSE && snap.files['three/LICENSE']);
  for (const [f, sha] of Object.entries(snap.files)) {
    const data = readFileSync(root + f);
    assert.equal(createHash('sha256').update(data).digest('hex'), sha, f);
  }
});
test('atlas build adapter disables core screen-space shimmer and installs shadow/water hooks', () => {
  const buildScript = readFileSync('scripts/atlas-build.mjs', 'utf8');
  assert.ok(buildScript.includes('pipeline.render(scene, camera, { shimmer: null });'));
  assert.ok(buildScript.includes('window.stage?.beforeShadow?.();'));
  assert.ok(buildScript.includes('this.beforeWater?.(this,camera);'));
});
