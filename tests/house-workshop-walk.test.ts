import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Walker, PlanetSurface, planets } from '../src/star/world';
import { planetRooms } from '../src/home/houses/planet';
import { houseDefault, houseId, price } from '../src/home/houses/design';
import { freshSave, migrateAndSanitizeSave } from '../src/game/save-codec';

test('real spherical walker enters, takes both stair flights and descends without jumping', () => {
  const g = new PlanetSurface(planets[0]),
    r = g.r + 1;
  // A flat graded test pad on this sphere, free of world decorations.
  g.landHeight = (n) => r / n.y - g.r;
  g.naturalObstacle = () => false;
  g.bridgeHeight = () => -Infinity;
  const d = { ...houseDefault(1), width: 9, depth: 8, floors: 2, height: 3, partition: 0 };
  g.rooms = planetRooms({ design: d, items: [] }, new Vector3(0, 1, 0), new Quaternion(), 1, g.r);
  const w = new Walker(g);
  w.reset(new Vector3(0, r, 6).normalize());
  const point = () => g.point(w.n, w.alt).sub(new Vector3(0, r, 0));
  const path = [
    [0, 2, 0.23],
    [0, 0.2, 0.23],
    [-3.61, 0.2, 0.23],
    [-3.61, -3.05, 1.73],
    [-2.15, -3.05, 1.73],
    [-2.15, 0.5, 3.23],
    [-1, 0.5, 3.23],
  ];
  for (const [x, z, h] of path.concat([...path].reverse())) {
    for (let i = 0; i < 230; i++) {
      const foot = point(),
        delta = new Vector3(x - foot.x, 0, z - foot.z).applyQuaternion(w.q.clone().invert());
      if (delta.length() < 0.04) break;
      delta.normalize();
      w.step(0.016, delta.x, delta.z, false, false, false, false);
    }
    for (let i = 0; i < 18; i++) w.step(0.016, 0, 0, false, false, false, false);
    assert.ok(point().distanceTo(new Vector3(x, h, z)) < 0.12, JSON.stringify({ x, z, h, foot: point() }));
  }
});
test('save migration keeps mixed style blueprints, furniture and paid amounts independent', () => {
  const save = freshSave(),
    house = {
      design: { ...houseDefault(2), wall: 0, trim: 4, locks: ['wall'] },
      items: [{ kind: 'chair', x: 0, z: 1, turn: 0, floor: 0, stored: false }],
    };
  save.life.housePlans = [house];
  save.life.home!.placed = [
    { id: 'dwelling', itemId: houseId, house, x: 2, y: 0, z: 50, yaw: 1.2, scale: 1, paidShells: price(house) },
  ];
  const { data } = migrateAndSanitizeSave(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(data.life.housePlans, [house]);
  assert.deepEqual(data.life.home!.placed[0].house, house);
  assert.equal(data.life.home!.placed[0].paidShells, price(house));
  data.life.housePlans![0].items[0].stored = true;
  assert.ok(!data.life.home!.placed[0].house!.items[0].stored);
});
