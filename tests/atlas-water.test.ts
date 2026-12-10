import { SlimeSolver } from '../src/slime/solver';
import { SurfaceBuilder } from '../src/slime/surface';
import { createWorld } from '../src/slime/world';
import { idlePose, type FrameInput } from '../src/slime/types';
import test from 'node:test';
import assert from 'node:assert/strict';
import { approachDistance, regions } from '../src/world-atlas/core/catalog';
import { Terrain } from '../src/world-atlas/collision/terrain';
import { submergedLight } from '../src/home/render/submersion';

test('diving preserves a closed fluid body below the buoyancy plane', () => {
  const world = createWorld({
    boxes: [],
    surfaces: [{ min: [-6, -6], max: [6, 6], height: -6 }],
    fluids: [{ min: [-6, -6], max: [6, 6], level: 0, sink: 0.14 }],
    bounds: { min: [-10, -8, -10], max: [10, 10, 10] },
  });
  const input: FrameInput = {
    anchor: [0, -3, 0],
    velocity: [0, 0, 0],
    forward: [0, 0, -1],
    spread: 0,
    grounded: false,
    submerged: true,
    recalling: false,
    impact: 0,
    pose: idlePose(),
    dt: 1 / 60,
    quality: 'balanced',
    commands: [],
    generation: 0,
  };
  const solver = new SlimeSolver(input.anchor, world);
  for (let i = 0; i < 12; i++) solver.step(input.dt, input);
  const frame = new SurfaceBuilder().build(solver, 'balanced', undefined, 0, true);
  assert.ok(frame.count > 500);
  for (let i = 1; i < frame.count * 3; i += 3) assert.ok(frame.positions[i] < 0 && frame.positions[i] > -6);
});
test('arrival protection covers the camera, landing and base at any heading', () => {
  assert.equal(approachDistance(10, 24, 10, 10, Math.PI / 2, true) < 1e-8, true);
  assert.ok(Math.abs(approachDistance(10, 24, 10, 10, Math.PI / 2, false) - 5.7) < 1e-8);
  assert.equal(approachDistance(7, 10, 10, 10, 0, true), 3);
});
test('a saved tree in the camera path relocates the gate without changing its key', () => {
  const r = { ...regions[0], points: [{ ...regions[0].points[0], x: 1000, z: 0, approach: Math.PI / 2 }] };
  const world = {
    sets: new Map(),
    ctx: [{ c: 1, s: 0 }],
    wedges: [{ group: { children: [] } }],
    terrain: { height: () => 3 },
    water: { levelAt: () => undefined },
    surfaceHeight: () => 3,
  };
  const stage = { world, T: { Raycaster: class {}, Vector3: class {} } };
  const clear = new Terrain(stage, r).sites[0];
  assert.deepEqual(clear.land, [1000, 3.08, 4]);
  const moved = new Terrain(stage, r, { placed: [], trees: [{ x: 1000, z: 12 }] } as any).sites[0];
  assert.ok(moved.valid && moved.p.key === clear.p.key);
  assert.ok(approachDistance(1000, 12, moved.x, moved.z, Math.PI / 2, true) > 4.5);
});
test('disc underwater light shares island absorption, shafts and caustics without a cloud texture', () => {
  const disc = submergedLight();
  assert.ok(
    disc.includes('oceanCaustics(') && disc.includes('rayBands') && disc.includes('exp(-uwDist * absorb)'),
  );
  assert.ok(!disc.includes('tClouds'));
  assert.ok(submergedLight('cloudVisibility').includes('float cloudSun = cloudVisibility;'));
});
