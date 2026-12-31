import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector2, Vector4 } from 'three';
import { DewFaces } from '../src/slime/dew-face';
import type { MeshFrame, ShotView, Vec } from '../src/slime/types';

function shot(id: number, overrides: Partial<ShotView> = {}): ShotView {
  return {id, age: 1, phase: 'active', radius: .18, center: [id, .12, 0], mergeProgress: 0, ...overrides};
}

function frame(shots: ShotView[], slots = shots.map(s => s.id), generation = 0): MeshFrame {
  return {
    generation, shots, clusterIds: [0, ...slots], centers: [[0, .2, 0], ...shots.map(s => s.center)],
    radii: [], count: 0, particleCount: 0, meshMs: 0, simMs: 0, overflow: false, grounded: true,
    spread: 0, positions: new Float32Array(0), normals: new Float32Array(0), slots: new Float32Array(0),
  };
}

const forward: Vec = [0, 0, -1];
function portrait() {
  const u: any = {};
  const faces = new DewFaces({Vector2, Vector4}, u);
  return {faces, states: u.uDewMiniFace.value as Vector4[], dirs: u.uDewMiniDir.value as Vector2[],
    mood: u.uDewMood.value as Vector4};
}

test('a five-drop volley blinks independently, even if the first drop merges and slots reorder', () => {
  const {faces, states, dirs} = portrait();
  const shots = [1, 2, 3, 4, 5].map(id => shot(id));
  const f = frame(shots);
  const blinked = new Set<number>();
  for (let i = 0; i < 180; i++) {
    for (const s of shots) s.age = i/60;
    faces.update(f, forward, i/60);
    for (let j = 1; j <= 5; j++) if (states[j].y > .8) blinked.add(j);
    assert.ok(states.filter(s => s.y > .8).length <= 1);
    if (states[4].y > .8) {
      const fourth = states[4].toArray();
      const reordered = frame(shots.slice(1), [4, 2, 5, 3]);
      faces.update(reordered, [1, 0, 0], i/60);
      assert.deepEqual(states[1].toArray(), fourth);
      assert.deepEqual(dirs[1].toArray(), [0, -1]);
      assert.deepEqual(states[5].toArray(), [0, 0, 0, 0]);
    }
  }
  assert.deepEqual([...blinked].sort(), [1, 2, 3, 4, 5]);
  faces.update(frame([shot(1)], [1], 1), [1, 0, 0], 3);
  assert.deepEqual(dirs[1].toArray(), [1, 0]);
});

test('only a supported landing squeezes the drop, independent of the parent and mirror draws', () => {
  const {faces, states, mood} = portrait();
  const impact = {landedAtAge: .93, supported: true};
  const drops = [shot(1, impact), shot(2), shot(3, {...impact, supported: false}),
    shot(4, {...impact, phase: 'returning'}), shot(5, {...impact, landedAtAge: .32})];
  faces.setMood('Squash');
  const f = frame(drops);
  faces.update(f, forward, 5);
  assert.ok(mood.x > .95);
  assert.deepEqual(states.slice(1).map(s => s.z), [1, 0, 0, 0, 0]);
  const original = states.map(s => s.toArray());
  faces.setMood('Happy');
  faces.update({...f, spread: 1}, forward, 5.1);
  assert.deepEqual(states.map(s => s.toArray()), original);
  assert.ok(mood.y > .8 && mood.x < .05);
  drops[0].age += .25;
  faces.update(f, forward, 5.25);
  assert.equal(states[1].z, 0);
});

test('the face stays hidden on attached drops on both mesh paths and fades out before recall', () => {
  const {faces, states} = portrait();
  const separating = shot(1, {phase: 'separating', age: .17});
  const merging = shot(2, {phase: 'merging'});
  const free = shot(3, {phase: 'returning'});
  const shots = [separating, merging, free];
  faces.update(frame(shots), forward, 0);
  assert.deepEqual(states.slice(1, 4).map(s => s.x), [0, 0, 1]);
  faces.update(frame(shots, [3]), forward, .1);
  assert.deepEqual(states.slice(1, 4).map(s => s.x), [1, 0, 0]);
  free.center = [.53, .2, 0];
  faces.update(frame(shots, [3]), forward, .2);
  assert.ok(Math.abs(states[1].x - .5) < 1e-6);
  free.center = [.46, .2, 0];
  faces.update(frame(shots, [3]), forward, .3);
  assert.equal(states[1].x, 0);
  faces.update(frame([]), forward, .4);
  assert.ok(states.every(s => s.x === 0));
});
