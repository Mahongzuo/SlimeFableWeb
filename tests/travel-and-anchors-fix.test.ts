import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { anchorCollisionBoxes, anchorObstacleCircles } from '../src/world-atlas/anchors/colliders';
import { createWorld } from '../src/slime/world';
import { islandAnchors } from '../src/home/anchors';
import { crew } from '../src/home/islands/glass/score';
import { promenades } from '../src/home/islands/glass/stroll';
import { palace, cliff } from '../src/home/islands/glass/sites';
import { blocks } from '../src/world-atlas/china/layout';
import { regions } from '../src/world-atlas/core/catalog';
import { islandTheme, volumeTheme } from '../src/ui/travel-loading';

test('anchor colliders block the monument core and pillars while keeping landing points clear', () => {
  for (const site of islandAnchors) {
    const boxes = anchorCollisionBoxes({
      x: site.x,
      y: site.y,
      z: site.z,
      kind: site.kind,
      approach: site.approach,
      name: site.id,
    });
    assert.ok(boxes.length >= 9, site.id);
    // Center plinth/core must overlap (site.x, site.y + 0.5, site.z)
    const centerBlocked = boxes.some(
      (b) =>
        site.x >= b.min[0] &&
        site.x <= b.max[0] &&
        site.z >= b.min[2] &&
        site.z <= b.max[2] &&
        site.y + 0.5 >= b.min[1] &&
        site.y + 0.5 <= b.max[1],
    );
    assert.ok(centerBlocked, `center not solid for ${site.id}`);
    // Landing point must stay outside every collider box with slime radius margin (0.35m)
    const [lx, ly, lz] = site.land;
    const world = createWorld({ boxes, surfaces: [], bounds: { min: [-5000, -50, -5000], max: [5000, 500, 5000] } });
    const stay = world.moveCapsule([lx, ly, lz], [0, 0, 0], 0.35, 0.9);
    assert.ok(Math.hypot(stay.position[0] - lx, stay.position[2] - lz) < 0.05, `${site.id} landing pushed out by collider`);

    // Front U-shaped court arms (both left & right) must block incoming slime capsules without clipping
    const main = site.kind === 'main';
    const scale = main ? 1 : 0.41;
    const end = main ? 0.91 : 0.62;
    const midR = ((1.88 + (main ? 3.18 : 3.59)) * 0.5) * scale;
    const outerR = (main ? 3.18 : 3.59) * scale;
    const rotY = Math.PI / 2 - site.approach;
    for (const a of [-end * 0.65, Math.PI + end * 0.65]) {
      const ux = Math.cos(a), uz = -Math.sin(a);
      const wx = ux * Math.cos(rotY) + uz * Math.sin(rotY);
      const wz = -ux * Math.sin(rotY) + uz * Math.cos(rotY);
      const startX = site.x + wx * (outerR + 1.4);
      const startZ = site.z + wz * (outerR + 1.4);
      const targetX = site.x + wx * midR;
      const targetZ = site.z + wz * midR;
      const hit = world.moveCapsule([startX, site.y + 0.02, startZ], [targetX - startX, 0, targetZ - startZ], 0.36, 0.9);
      const distFromCenter = Math.hypot(hit.position[0] - site.x, hit.position[2] - site.z);
      assert.ok(
        distFromCenter >= outerR + 0.25,
        `${site.id} front court arm failed to block slime (reached r=${distFromCenter.toFixed(2)}m < ${(outerR + 0.25).toFixed(2)}m)`,
      );
    }

    const circles = anchorObstacleCircles({ x: site.x, y: site.y, z: site.z, kind: site.kind, approach: site.approach });
    assert.ok(circles.length >= 5);
  }
});

test('Nora and glass island pier strolls stay clear of main pier teleport beacons', () => {
  // Palace main anchor is at local (2.15, 1.1, 89)
  const [nx, , nz] = crew[0];
  assert.ok(Math.hypot(nx - 2.15, nz - 89) > 4.0, 'Nora must stand clear of Garden Pier anchor');

  const checkPier = (id: typeof palace | typeof cliff, ax: number, az: number) => {
    for (const lane of promenades(id)) {
      if (Math.abs(lane[1] - 1.1) > 0.4) continue;
      const [x1, , z1, x2, z2] = lane;
      for (let t = 0; t <= 10; t++) {
        const x = x1 + ((x2 - x1) * t) / 10;
        const z = z1 + ((z2 - z1) * t) / 10;
        assert.ok(Math.hypot(x - ax, z - az) > 3.5, `${id} pier lane passes through anchor at (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
  };
  checkPier(palace, 2.15, 89);
  checkPier(cliff, -2.15, 89);
});

test('Shanghai workshops stay off the Bund motorway and all China workshops stay clear of anchors', () => {
  const bund = (z: number) => 1370 + 75 * Math.sin(z / 240);
  // Shanghai rooms 0 and 1 are along the Bund; room 2 is in Shikumen west of the Bund.
  for (const j of [0, 1]) {
    const [bx, , bz] = blocks[1][j];
    const roadEast = bund(bz) - 200; // Bund road spans [bund - 214, bund - 200]
    const bankRail = bund(bz) - 178;
    const bldgWest = bx - 6.8;
    const bldgEast = bx + 7.2;
    assert.ok(bldgWest > roadEast + 1.5, `Shanghai room ${j} encroaches on Bund road`);
    assert.ok(bldgEast < bankRail - 1.5, `Shanghai room ${j} encroaches on river rail`);
  }

  const chinaRegions = regions.filter((r) => r.n === 3);
  for (const r of chinaRegions) {
    const rooms = blocks[r.i];
    for (const p of r.points) {
      if (p.kind === 'poi') continue;
      for (let j = 0; j < rooms.length; j++) {
        const d = Math.hypot(p.x - rooms[j][0], p.z - rooms[j][2]);
        assert.ok(d > 14, `${r.id} ${p.key} too close to room ${j} (${d.toFixed(1)}m)`);
      }
    }
  }
});

test('all 11 major map travel loading backgrounds exist on disk', () => {
  const expected = [
    islandTheme('home'),
    islandTheme('cangque'),
    islandTheme('atlantis'),
    islandTheme('four-harbors'),
    islandTheme('crystal-palace'),
    islandTheme('cliff-house'),
    volumeTheme(1),
    volumeTheme(2),
    volumeTheme(3),
    volumeTheme(4),
    volumeTheme(5),
  ];
  assert.equal(new Set(expected).size, 11);
  for (const id of expected) {
    const file = path.resolve('public/assets/travel-bg', `${id}.jpg`);
    assert.ok(fs.existsSync(file), `missing travel background: ${file}`);
    assert.ok(fs.statSync(file).size > 20_000, `travel background unexpectedly tiny: ${file}`);
  }
});
