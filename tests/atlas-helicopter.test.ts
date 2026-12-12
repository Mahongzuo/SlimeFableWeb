import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { regions, radius, rebase } from "../src/world-atlas/core/catalog";
import {
  offset,
  pickup,
  landing,
  sector,
  padAt,
} from "../src/world-atlas/travel/airspace";
import { helix } from "../src/world-atlas/models/helix";
import type { Vec } from "../src/slime/types";

const field = (r = regions[0]) =>
  ({
    region: r,
    stage: { world: { surfaceHeight: () => 1 } },
    terrain: { r, water: () => undefined, trees: () => [], sites: [] },
    s: {
      yaw: 1.12,
      position: [1000, 1, 0],
      world: { support: () => 1, cast: () => null, fluid: () => null },
    },
  }) as any;

test("all 40 districts support pickup, landing and the same approach from the door", () => {
  for (const r of regions) {
    const a = field(r);
    const pad = pickup(a)!;
    const feet = offset(pad.origin, pad.yaw, 2.52, 0, -0.46);
    assert.ok(Math.hypot(feet[0] - 1000, feet[2]) < 1e-6);
    assert.ok(landing(a, [1000, 33, 0], pad.yaw));
    assert.equal(landing(a, [0, 54, 0], 0), undefined);
    assert.equal(sector([radius(r.n) + 60, 45, 0], r, 110), undefined);
    const target = regions.find((q) => q.n === r.n && q.i === (r.i + 1) % 8)!;
    const p: Vec = [1200, 500, 0];
    const q = sector(rebase(p, target.i, r.i, 90), r, 90)!;
    assert.equal(q.r.id, target.id);
    assert.ok(Math.hypot(q.p[0] - 1200, q.p[2]) < 1e-6);
    const relative = offset(q.p, q.turn, 0, 0, -15);
    const old = rebase(relative, target.i, r.i, 90),
      start = rebase(q.p, target.i, r.i, 90);
    assert.ok(Math.abs(old[2] - start[2] + 15) < 1e-6);
  }
});

test("terrain, rotor and passenger clearance gate boarding and alighting", () => {
  for (const change of [
    (a) => (a.terrain.water = () => 2),
    (a) => (a.terrain.trees = () => [{}]),
    (a) => (a.s.world.cast = () => ({ t: 0.7 })),
    (a) => (a.s.world.support = () => null),
    (a) => (a.stage.world.surfaceHeight = () => 38),
    (a) => (a.s.world.support = (x: number, z: number) => x + z),
  ]) {
    const a = field();
    change(a);
    assert.equal(pickup(a), undefined);
    assert.equal(landing(a, [1000, 15, 0], 0), undefined);
  }
  const a = field();
  a.terrain.sites = [{ valid: true, p: { kind: "main" }, x: 1000, z: 0 }];
  assert.equal(padAt(a, 1000, 0, 0), undefined);
  assert.ok(landing(a, [1000, 20, 0], 0));
});

test("a sloping arrival can use a clear short hop to a nearby level patch", () => {
  const a = field();
  a.s.world.support = (x: number, z: number) =>
    Math.hypot(x - 1000, z) < 3 ? 1.75 : 1;
  a.s.position[1] = 1.75;
  const pad = pickup(a)!;
  assert.deepEqual(pad.start, a.s.position);
  assert.ok(Math.abs(Math.hypot(pad.feet[0] - 1000, pad.feet[2]) - 4.1) < 1e-6);
  a.s.world.cast = (p: Vec) =>
    p[0] === 1000 && p[2] === 0 ? { t: 0.5 } : null;
  assert.equal(pickup(a), undefined);
});

test("each flight releases its own shadow casters and keeps the scenery", () => {
  const shadows = {
    casters: ["scenery"] as any[],
    register(m: any) {
      this.casters.push(m);
    },
  };
  const scene = new T.Scene();
  for (let i = 0; i < 3; i++) {
    const m = helix({ T, world: { shadows } });
    scene.add(m.root);
    m.animate(1.7, 1, 0.08);
    assert.ok(shadows.casters.length > 1);
    let meshes = 0;
    m.root.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      }
    });
    assert.ok(meshes <= 12);
    m.dispose();
    assert.deepEqual(shadows.casters, ["scenery"]);
    assert.equal(scene.children.length, 0);
  }
});
