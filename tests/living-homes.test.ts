import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layout,
  houseDefault,
  houseBoxes,
  price,
  readHouse,
  quote,
  type HouseData,
} from '../src/home/houses/design';
import { traceGuest, guestField } from '../src/home/houses/guest-path';
import type { Box, Vec } from '../src/slime/types';
test('visitor crosses a real deck, cannot bypass a sealed entrance, resumes after moving a screen', () => {
  const data: HouseData = { design: { ...houseDefault(), partition: 0 }, items: [] };
  const gate: Box = { min: [-1.12, 0, 4.67], max: [1.12, 2, 4.85], name: 'screen' };
  const boxes: Box[] = [
    ...houseBoxes({ id: 'test', x: 0, y: 0, z: 0, yaw: 0, house: data } as any),
    { name: 'drawn-footbridge-1', min: [-0.95, -0.1, 7.5], max: [0.95, 0.07, 11] },
  ];
  const start: Vec = [0, 0, 13],
    goal: Vec = [2, 0.23, -2],
    route = () =>
      traceGuest(
        start,
        goal,
        guestField(
          {
            boxes,
            ground: (x, z) => (z > 7.6 && z < 10.9 ? -1 : 0),
            fluid: (x, z) => (z > 7.6 && z < 10.9 ? 0 : null),
          },
          start,
          0.28,
        ),
      );
  const good = route();
  assert.ok(good.arrived && good.bridge);
  boxes.push(gate);
  assert.equal(route().arrived, false);
  gate.min[0] += 3;
  gate.max[0] += 3;
  assert.ok(route().arrived);
});

import { getFloor, suite, snapshotRoom, turnRoom, draftProblem, interior } from '../src/home/houses/floor-plan';
import { showcase } from '../src/home/houses/examples';
import { activities, pour } from '../src/home/houses/activities';
import { freshLife, ensureHome } from '../src/life/state';
import { sampleDesign, reconcile } from '../src/home/houses/design';
import { gates, fenceSections, platformCells, yardCharge, yardPaid } from '../src/home/studio/courtyard';
import type { StudioStroke } from '../src/home/studio/terrain';
test('36 legacy homes preserve geometry and price, old plans remain unedited', () => {
  for (let i = 0; i < 36; i++) {
    const design = sampleDesign(Math.floor(i / 6), i % 6),
      d = { design, items: [] };
    assert.deepEqual(readHouse(d), d);
    assert.deepEqual(layout(readHouse(d)!.design), layout(design));
    assert.equal(quote(d, true), 0);
    assert.equal(quote(d, false), price(d));
  }
});
test('all three new houses fit their furniture, circulate, and reload without losing a floor', () => {
  for (let i = 0; i < 3; i++) {
    const data = showcase(i),
      p = layout(data.design);
    assert.equal(draftProblem(data, p), '');
    reconcile(data);
    assert.ok(data.items.every((f) => !f.stored));
    assert.deepEqual(readHouse(JSON.parse(JSON.stringify(data))), data);
    const l = freshLife(),
      h = ensureHome(l);
    const home = { house: data, x: 5, y: 0, z: 6, yaw: 0.38, id: 'plot' } as any;
    h.placed.push(home);
    const boxes = houseBoxes(home),
      list = activities(l, () => 0);
    for (const seat of list.filter((t) => !t.floor && ['cushions', 'nest'].includes(t.kind))) {
      const probe = guestField(
        { boxes, ground: () => 0, fluid: () => null },
        seat.path,
        0.32,
        new Set([seat.blockedBy]),
      );
      const tr = traceGuest(seat.path, seat.point, probe);
      assert.ok(tr.arrived, i + ' ' + seat.kind + ' ' + tr.blocker);
    }
  }
});
test('shared walls have one physical member; rotating a furnished room four times is reversible', () => {
  const data: HouseData = {
    design: { ...houseDefault(), partition: 0 },
    items: [{ kind: 'chair', turn: 1, floor: 0, x: -2, z: 0, stored: false }],
  };
  const a = getFloor(data, 0);
  a.rooms.push(suite('left', -2, 0, 4, 4), suite('right', 2, 0, 4, 4));
  assert.equal(interior(a).filter((w) => w.axis === 'z' && w.at === 0).length, 1);
  assert.equal(draftProblem(data, layout(data.design)), '');
  const m = snapshotRoom(data, 0, a.rooms[0]),
    copy = structuredClone(m);
  for (let j = 0; j < 4; j++) turnRoom(m);
  assert.deepEqual(m, copy);
  a.rooms[1].x--;
  assert.equal(draftProblem(data, layout(data.design)), 'clash');
  const fallback = readHouse(data)!;
  assert.ok(fallback.recovery);
  assert.equal(fallback.design.draft, undefined);
});
test('moving the upstairs facade makes a supported terrace, never a billable double slab', () => {
  const data = showcase(0),
    d = data.design,
    p = layout(d);
  const old = layout({ ...d, draft: undefined });
  assert.equal(Math.round(old.area - p.area), 17);
  const deck = p.parts.find((t) => t.kind === 'deck' && t.level === 1)!;
  assert.ok(deck);
  assert.equal(deck.z - deck.d / 2, p.rooms[1].z + p.rooms[1].d / 2);
  assert.ok(p.holes.some((t) => t.door && t.face === 0 && t.level === 1));
});
test('crossings are order independent, preserve old fences and support locked gates', () => {
  const wall: StudioStroke = {
    id: 'w',
    type: 'fence',
    p: [
      [-8, 0],
      [0, 0],
      [8, 0],
    ],
    w: 1,
  };
  const road: StudioStroke = {
    id: 'r',
    type: 'stonepath',
    p: [
      [0, -2],
      [0, 0],
      [0, 2],
    ],
    w: 2,
  };
  assert.equal(gates(wall, [wall, road]).length, 0);
  road.linked = true;
  const cuts = gates(wall, [wall, road]);
  assert.equal(cuts.length, 1);
  assert.deepEqual(gates(wall, [road, wall]), cuts);
  const s = fenceSections(wall, cuts);
  assert.equal(s.portals.length, 1);
  assert.ok(s.lines.every(([a, b]) => a[0] > 1 || b[0] < -1));
  assert.deepEqual(gates({ ...wall, gates: cuts }, [wall]), cuts);
  assert.equal(gates(wall, [wall]).length, 0);
});
test('each platform cell charged once, no refund from a creative extension', () => {
  const a: StudioStroke = {
    type: 'yard-platform',
    id: 'a',
    level: 0.1,
    w: 1,
    p: [
      [0, 0],
      [2, 2],
    ],
  };
  assert.equal(yardCharge([], [a], false), 9);
  const b = {
    ...structuredClone(a),
    id: 'b',
    p: [
      [2, 0],
      [3, 2],
    ],
  } as StudioStroke;
  const both = [structuredClone(a), b];
  assert.equal(yardCharge([a], both, true), 0);
  assert.equal(platformCells(both).size, 12);
  assert.equal(yardPaid(both), 9);
  const kept = [structuredClone(b)];
  assert.equal(yardCharge(both, kept, false), -6);
  assert.equal(yardCharge(kept, [], false), -3);
});
test('tea and the fixed cottage share one daily companion grant', () => {
  const l = freshLife(),
    home = ensureHome(l);
  const pet = { id: 'fox', affection: 475, mood: 50 } as any;
  home.ranch!.animals.push(pet);
  const now = Date.now();
  assert.equal(pour(l, 'fox', 'crop-tea', now), false);
  assert.equal(pet.affection, 475);
  assert.ok(pour(l, 'fox', '', now));
  assert.ok(pour(l, 'fox', '', now));
  assert.equal(pet.affection, 495);
  assert.ok(pour(l, 'fox', '', now + 86400000));
  assert.equal(pet.affection, 500);
});

import { variant } from '../src/home/houses/design';
import { canInteract, nearby } from '../src/home/houses/activities';
import { restoreLayoutSnapshot, saveLayoutSnapshot } from '../src/life/home-snapshots';
import { migrateAndSanitizeSave } from '../src/game/save-codec';

test('a remodel cannot strand an exterior door after a setback or balcony is removed', () => {
  const data = showcase(0),
    d = data.design;
  const f = getFloor(data, 1);
  f.changes.edge3 = [{ kind: 'door', at: 1.2, size: 1.5 }];
  assert.equal(draftProblem(data, layout(d)), '');
  for (let seed = 1; seed < 33; seed++) {
    const design = variant(d, 'all', seed);
    assert.deepEqual(design.draft, d.draft);
    assert.equal(draftProblem({ ...data, design }, layout(design)), '');
  }
  d.draft!.retreat = 0;
  d.balcony = false;
  assert.equal(draftProblem(data, layout(d)), 'support');
  d.balcony = true;
  f.changes.edge3.push({ kind: 'window', at: 1.7, size: 1 });
  assert.equal(draftProblem(data, layout(d)), 'cut');
});
test('an exterior window on another side of an enclosed office cannot unlock night reading', () => {
  const life = freshLife(),
    home = ensureHome(life),
    data: HouseData = { design: { ...houseDefault(), partition: 0 }, items: [] };
  getFloor(data, 0).rooms.push(suite('study', 0, 0, 4, 4));
  data.items = [
    { kind: 'desk', x: 0, z: 0, stored: false, turn: 0, floor: 0 },
    { kind: 'shelf', x: 2.99, z: 0, stored: false, turn: 0, floor: 0 },
  ];
  home.placed.push({ id: 'plot', house: data, x: 0, z: 0, y: 0, yaw: 0 } as any);
  const list = activities(life, () => 0);
  assert.equal(list[0].windows, false);
  assert.equal(nearby(list, list[0], 'shelf').length, 0);
  assert.equal(canInteract([2.2, 0.23, 0], list[0]), false);
  assert.equal(canInteract([0, 0.23, 2.2], list[0]), true);
});
test('a road that doubles back on the same side creates no gate and two real crossings merge', () => {
  const wall: StudioStroke = {
    id: 'w',
    type: 'courtyard-wall',
    linked: true,
    p: [
      [-8, 0],
      [8, 0],
    ],
    w: 1,
  };
  const road: StudioStroke = {
    id: 'r',
    type: 'stonepath',
    p: [
      [0, -2],
      [0, 0],
      [0.5, -2],
    ],
    w: 1.5,
  };
  assert.deepEqual(gates(wall, [wall, road]), []);
  road.p[2][1] = 2;
  const other: StudioStroke = {
    ...road,
    id: 'r2',
    p: [
      [1, -2],
      [1, 2],
    ],
  };
  const both = gates(wall, [other, wall, road]);
  assert.equal(both.length, 1);
  assert.ok(both[0].to - both[0].from > 3);
  assert.equal(gates(wall, [wall, road], () => false).length, 0);
});
test('a free restore of paid decking never refunds shells, inventory and wishes survive the snapshot', () => {
  const life = freshLife(),
    h = ensureHome(life);
  h.strokes = [
    {
      type: 'yard-platform',
      id: 'a',
      level: 0.1,
      w: 1,
      p: [
        [0, 0],
        [2, 2],
      ],
    },
  ];
  yardCharge([], h.strokes, false);
  const saved = saveLayoutSnapshot(life, 'tea').snapshot!;
  h.creative = true;
  h.strokes = [];
  life.records['living-wish-2'] = 100;
  const before = life.coins;
  assert.equal(restoreLayoutSnapshot(life, saved.id).ok, true);
  assert.equal(yardPaid(h.strokes), 0);
  assert.equal(yardCharge(h.strokes, [], false), 0);
  assert.equal(life.coins, before);
  assert.equal(life.records['living-wish-2'], 100);
});
test('both plan sizes and damaged structured edits survive the regular save migration', () => {
  const life = freshLife(),
    home = ensureHome(life);
  const cottage = showcase(1);
  life.housePlans = [cottage];
  life.roomPlans = [snapshotRoom(cottage, 0, getFloor(cottage, 0).rooms[0])];
  home.placed.push({
    id: 'plot',
    itemId: 'custom-residence',
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    scale: 1,
    house: showcase(2),
    paidShells: 55,
  } as any);
  home.placed[0].house!.design.draft!.levels[0].paint = -8;
  const after = migrateAndSanitizeSave({ v: 2, life }).data.life;
  assert.equal(after.housePlans?.length, 1);
  assert.equal(after.roomPlans?.[0].items.length, 3);
  assert.ok(after.home!.placed[0].house!.recovery);
  assert.equal(after.home!.placed[0].paidShells, 55);
});
