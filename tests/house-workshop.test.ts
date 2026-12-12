import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import {
  layout,
  variant,
  houseDefault,
  sampleDesign,
  houseId,
  houseBoxes,
  minimum,
  quote,
  readHouse,
  price,
  reconcile,
  physical,
  within,
  type HouseData,
} from '../src/home/houses/design';
import { houseVisual } from '../src/home/houses/visual';
import { planetRooms } from '../src/home/houses/planet';
import { createWorld } from '../src/slime/world';
import { space, readStars, landmarks } from '../src/star/settlement';
import { PlanetSurface, planets } from '../src/star/world';
import { regions, inside } from '../src/world-atlas/core/catalog';
import { canPlaceProp, BUILD_ITEMS } from '../src/home/build-catalog';
import { freshLife, ensureHome } from '../src/life/state';
import { saveLayoutSnapshot, restoreLayoutSnapshot } from '../src/life/home-snapshots';
const house = (style = 0): HouseData => ({
  design: { ...houseDefault(style), width: 16, depth: 18, floors: 3 },
  items: [],
});
const instance = (data = house()) => ({
  id: 'house-test',
  itemId: houseId,
  house: data,
  width: data.design.width,
  depth: data.design.depth,
  x: 0,
  y: 0,
  z: 0,
  scale: 1,
  yaw: 0,
  paidShells: price(data),
});
for (let style = 0; style < 6; style++)
  test('100 consistent layouts, style ' + style, () => {
    const seen = new Set<string>();
    for (let i = 1; i <= 100; i++) {
      const d = variant(house(style).design, 'all', i * 1987),
        p = layout(d);
      assert.equal(minimum(d).bad, false);
      assert.deepEqual(d, readHouse(JSON.parse(JSON.stringify({ design: d, items: [] })))?.design);
      assert.deepEqual(d, variant(house(style).design, 'all', i * 1987));
      assert.ok(p.area > 0 && p.area <= d.width * d.depth * d.floors);
      assert.ok(p.holes.some((t) => t.level === 0 && t.door && t.face === 0));
      assert.ok(p.parts.every((a) => [a.w, a.d, a.h].every((v) => Number.isFinite(v) && v > 0)));
      for (const hole of p.holes) {
        assert.ok(
          !p.parts.some(
            (t) =>
              t.level === hole.level &&
              t.kind === 'wall' &&
              within(t, hole.x, hole.z) &&
              t.y < hole.y + hole.h - 0.001 &&
              t.y + t.h > hole.y + 0.001,
          ),
        );
      }
      assert.equal(
        p.parts.filter((t) => t.kind === 'step').length,
        (d.floors - 1) * (2 * Math.ceil(d.height / 0.44) + 1),
      );
      seen.add(JSON.stringify([p.holes, d.roof, d.shape, d.height]));
      if (i <= 6) {
        const sample = sampleDesign(style, i - 1);
        assert.equal(minimum(sample).bad, false);
        assert.equal(sample.style, style);
        assert.deepEqual(readHouse({ design: sample, items: [] })?.design, sample);
        const model = houseVisual({ design: sample, items: [] });
        assert.ok(model.group.children.length > 1);
        model.dispose();
      }
    }
    assert.equal(seen.size, 100);
  });
test('entry and switchback steps support continuous ascent and descent on ground and radial planes', () => {
  const data = house(1),
    d = data.design,
    p = layout(d),
    w = createWorld({ boxes: houseBoxes(instance(data)), surfaces: [] });
  const radial = planetRooms(data, new Vector3(0, 1, 0), new Quaternion(), 1, 50);
  let y = p.rise;
  const route = [
    [p.entrance, d.depth / 2, p.rise],
    ...p.parts
      .filter((t) => t.kind === 'step')
      .sort((a, b) => a.y - b.y)
      .map((t) => [t.x, t.z, t.y + t.h]),
  ];
  for (const [x, z, target] of route.concat([...route].reverse())) {
    const foot = w.support(x, z, y)!;
    assert.ok(Math.abs(foot - target) < 0.001, JSON.stringify([x, z, y, target, foot]));
    const pt = new Vector3(x, 51 + target, z),
      n = pt.clone().normalize(),
      alt = (51 + y) / n.y - 50;
    const result = radial(n, alt);
    assert.ok(
      !result.blocked && Math.abs(result.floor - (pt.length() - 50)) < 0.001,
      JSON.stringify([result, x, z, y, target]),
    );
    y = target;
  }
  assert.equal(w.cast([p.entrance, 0.82, d.depth / 2 + 1], [p.entrance, 0.82, d.depth / 2 - 1], 0.12), null);
  assert.ok(w.cast([d.width / 2 - 1, 0.8, 0], [d.width / 2 + 1, 0.8, 0], 0.1));
});
test('stepped terraces connect to upper doors, with one structural deck and no overlapping roof or extra cost', () => {
  const data = house(3),
    d = data.design;
  Object.assign(d, { shape: 5, balcony: true, terrace: true });
  const p = layout(d);
  const high = p.rise + (d.floors - 1) * d.height;
  assert.equal(p.roofs.length, 1);
  const w = createWorld({ boxes: houseBoxes(instance(data)), surfaces: [] });
  for (const side of [-1, 1]) {
    const x = (side * (d.width - d.wing)) / 2;
    const door = p.holes.find(
      (t) => t.door && t.level === d.floors - 1 && t.face === 0 && Math.abs(t.x - x) < 0.01,
    )!;
    assert.ok(door);
    assert.equal(w.cast([x, high + 0.55, door.z - 0.55], [x, high + 0.55, door.z + 0.55], 0.16), null);
    assert.ok(Math.abs(w.support(x, door.z + 1, high + 0.1)! - high) < 0.001);
    assert.ok(w.cast([x, high + 0.55, d.depth / 2 - 0.5], [x, high + 0.55, d.depth / 2 + 0.5], 0.12));
  }
  d.terrace = false;
  assert.equal(layout(d).area, p.area);
  assert.equal(layout(d).roofs.length, 3);
});
test('paid and free housing, mixed edits, storage, snapshot, locked parameters', () => {
  const a = house(),
    b = house();
  b.design.floors = 4;
  assert.equal(quote(a, true), 0);
  assert.equal(quote(a, false, a, 0), 0);
  assert.equal(quote(b, false, a, price(a)), price(b));
  assert.equal(quote(a, false, b, 0), 0);
  b.items.push({ kind: 'chair', floor: 4, x: 0, z: 0, stored: false, turn: 0 });
  reconcile(b);
  assert.ok(b.items[0].stored);
  const life = freshLife(),
    h = ensureHome(life);
  h.placed = [instance()];
  const snap = saveLayoutSnapshot(life, 'a');
  life.home!.creative = true;
  life.home!.placed = [];
  const coins = life.coins;
  assert.ok(restoreLayoutSnapshot(life, snap.snapshot!.id).ok);
  assert.equal(life.home!.placed[0].paidShells, 0);
  assert.equal(life.coins, coins);
  assert.equal(variant({ ...a.design, locks: ['roof'] }, 'roof', 11).roof, a.design.roof);
  assert.ok(minimum({ ...b.design, width: 3 }).bad);
});
test('40 district boundaries, protected landmarks, footprint overlap and layout roundtrip', () => {
  assert.equal(regions.length, 40);
  for (const region of regions) {
    const d = house();
    d.design = houseDefault(region.i % 6);
    const t = instance(d);
    const valid = (x: number, z: number) =>
      inside(region, x, z, 16) &&
      !region.points.some((p) => Math.hypot(x - p.x, z - p.z) < 22) &&
      !region.building?.protected?.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 9);
    for (let x = 80; x < 2200; x += 10)
      if (valid(x, 0)) {
        t.x = x;
        break;
      }
    assert.ok(valid(t.x, 0));
    assert.ok(!valid(0, 0));
    const def = { ...BUILD_ITEMS[houseId], width: t.width, depth: t.depth };
    assert.ok(canPlaceProp(def, t.x, 0, 1, [], 0, null, [], 0, true).ok);
    assert.ok(!canPlaceProp(def, t.x, 0, 1, [t], 0, null, [], 0, true).ok);
    assert.deepEqual(readHouse(JSON.parse(JSON.stringify(t)).house), d);
  }
});
test('30 planet surface siting, house, plan and snapshot decoding', () => {
  assert.equal(planets.length, 30);
  for (const planet of planets) {
    const g = new PlanetSurface(planet),
      base = landmarks(g),
      data = house();
    Object.assign(data.design, { width: 3, depth: 3, floors: 1, porch: false });
    const n = new Vector3();
    let ok = false;
    for (let i = 0; i < 1500; i++) {
      n.setFromSphericalCoords(1, Math.acos(1 - (2 * (i + 0.5)) / 1500), i * 2.39996);
      if (space(g, n, 2.13, base)) {
        ok = true;
        break;
      }
    }
    assert.ok(ok, planet.id);
    const life = freshLife(),
      site = {
        house: data,
        asset: houseId,
        id: 'test',
        kind: '建筑',
        name: '自建住宅',
        n: n.toArray(),
        width: 3,
        depth: 3,
        paid: 9,
      };
    life.stars = {
      [planet.id]: { built: [site], plans: [{ name: 'a', id: 'plan', sites: [site] }], undo: [site] },
    } as any;
    readStars(life);
    const b = life.stars![planet.id];
    for (const saved of [b.built, b.plans![0].sites, b.undo!]) assert.deepEqual(saved[0].house, data);
  }
});
