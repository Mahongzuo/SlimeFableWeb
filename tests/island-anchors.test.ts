import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorId, anchorSpecs, anchorStep, islandAnchors } from '../src/home/anchors';
import { crystalObstacle, homeAnchorObstacles } from '../src/home/anchor-clearance';
import { LAKE } from '../src/world/map';
import { riverDistance } from '../src/home/waterway';
import { mapRegion } from '../src/home/people/locations';
import { ensureHome, type LifeData } from '../src/life/state';

test('each island keeps one main anchor and every search has a frozen landing', () => {
  assert.equal(islandAnchors.length, anchorSpecs.length);
  assert.equal(new Set(islandAnchors.map(site => site.id)).size, islandAnchors.length);
  for (const island of ['home', 'cangque', 'atlantis', 'four-harbors'])
    assert.equal(islandAnchors.filter(site => site.island === island && site.kind === 'main').length, 1);
  for (const site of islandAnchors) {
    assert.equal(site.id, anchorId(site));
    const dx = site.land[0] - site.x, dz = site.land[2] - site.z;
    assert.ok(Math.abs(Math.hypot(dx, dz) - anchorStep(site.kind)) < 0.05, site.id);
    const turn = Math.atan2(dz, dx) - site.approach;
    assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.02, site.id);
    assert.equal(mapRegion([site.x, site.y, site.z]), site.island, site.id);
    if (site.island !== 'home') continue;
    for (const [x, , z] of [[site.x, site.y, site.z], site.land] as [number, number, number][]) {
      assert.ok(Math.hypot((x - LAKE.center[0]) / LAKE.rx, (z - LAKE.center[1]) / LAKE.rz) > 1.02, site.id);
      assert.ok(riverDistance(x, z) > 3, site.id);
    }
  }
});

test('home anchor crystals stay clear of houses, walls and crowns', () => {
  const { boxes, pads } = homeAnchorObstacles();
  for (const site of islandAnchors.filter(s => s.island === 'home')) {
    const hit = crystalObstacle(site.x, site.y, site.z, site.kind, boxes, pads);
    assert.equal(hit, undefined, site.id + ' ' + hit);
  }
});

test('anchors on one island are far enough apart to be worth a warp', () => {
  const min: Record<string, number> = { home: 68, cangque: 70, atlantis: 120, 'four-harbors': 100 };
  for (const [island, gap] of Object.entries(min)) {
    const sites = islandAnchors.filter(site => site.island === island);
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) {
      const d = Math.hypot(sites[i].x - sites[j].x, sites[i].z - sites[j].z);
      assert.ok(d >= gap, `${sites[i].id} ↔ ${sites[j].id} ${d.toFixed(1)}m`);
    }
  }
});

test('only visited beacons stay in the home save', () => {
  const life = { coins: 0, bag: {}, dex: {}, plots: {}, requests: null, records: {} } as LifeData;
  ensureHome(life).anchorsLit = ['home/park', 'home/gate', 'made-up'];
  assert.deepEqual(ensureHome(life).anchorsLit, ['home/park']);
});
