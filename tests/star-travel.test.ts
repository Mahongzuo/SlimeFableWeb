import test from 'node:test';
import assert from 'node:assert/strict';
import { PlanetSurface, Walker, planets, atlas, clusters, chartPlacement, Y, V, travelSave, planetPitchBounds } from '../src/star/world';
import { PlanetMeadowMotion, PlanetWaterRipples, trailKindForElement, MAX_PLANET_RIPPLES } from '../src/star/fx';
import { sphericalGrassDensity, isPatchHorizonVisible } from '../src/star/ecology';
import { freshSave, migrateAndSanitizeSave, mergeSaveData } from '../src/game/save-codec';

test('star atlas opens all thirty distinct planets across six clusters with varied hydrology, flora and sky', () => {
  assert.equal(clusters.length, 6);
  assert.equal(planets.length, 30);
  assert.equal(new Set(planets.map((p) => p.id)).size, 30);
  assert.equal(new Set(planets.map((p) => p.name)).size, 30);
  assert.equal(new Set(atlas.flat()).size, 30);
  assert.deepEqual(
    planets.slice(0, 3).map((p) => [p.id, p.gravity]),
    [
      ['sun', 0.75],
      ['jade', 1],
      ['ice', 0.55],
    ],
  );
  // Every cluster has exactly 5 worlds
  for (let c = 0; c < 6; c++) {
    assert.equal(planets.filter((p) => p.cluster === c).length, 5);
  }
  // Ensure genuine diversity across hydrology, flora, terrain and planetary rings
  assert.ok(new Set(planets.map((p) => p.hydrology)).size >= 8);
  assert.ok(new Set(planets.map((p) => p.flora.archetype)).size >= 9);
  assert.ok(new Set(planets.map((p) => p.terrain.archetype)).size >= 10);
  assert.ok(planets.filter((p) => !!p.rings).length >= 5);
  // Verify star-chart placements are finite & strictly non-overlapping across all 30 planets + rings
  const dirs = planets.map((_, i) => chartPlacement(i));
  assert.ok(dirs.every((d) => Number.isFinite(d.distance) && d.distance >= 14 && d.radius >= 2));
  let minGap = Infinity;
  for (let i = 0; i < dirs.length; i++) {
    const a = dirs[i];
    for (let j = i + 1; j < dirs.length; j++) {
      const b = dirs[j];
      const dot = Math.max(-1, Math.min(1, a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1] + a.dir[2] * b.dir[2]));
      const ang = Math.acos(dot);
      minGap = Math.min(minGap, ang);
      const clearance = ang - a.angularRadius - b.angularRadius;
      assert.ok(
        ang >= 0.36 && clearance >= 0.08,
        `chart overlap between ${planets[i].id} and ${planets[j].id}: ang=${((ang * 180) / Math.PI).toFixed(1)}deg clearance=${((clearance * 180) / Math.PI).toFixed(1)}deg`,
      );
    }
  }
  assert.ok(minGap >= 0.36, `minGap=${minGap}`);
});
for (const p of planets.slice(0, 3)) {
  const g = new PlanetSurface(p);
  test(p.id + ' transports the tangent frame over both poles and around two great circles', () => {
    for (const dx of [0, 1]) {
      const w = new Walker(g);
      w.reset(g.at(0, 4));
      const start = w.n.clone();
      for (let i = 0; i < 2048; i++) {
        const d = (2 * Math.PI * g.r) / 2048;
        w.advance(dx * d, (1 - dx) * d, false);
        assert.ok(Y.clone().applyQuaternion(w.q).distanceTo(w.n) < 1e-9);
        if (i === 1023) assert.ok(w.n.dot(start) < -0.999999);
      }
      assert.ok(w.n.distanceTo(start) < 1e-9);
    }
  });
}
test('all 30 planets have deterministic terrain, clear landing dock, swimmable basin, and seam-free height', () => {
  for (const p of planets) {
    const g = new PlanetSurface(p);
    assert.deepEqual(
      g.trees.map((t) => t.id),
      new PlanetSurface(p).trees.map((t) => t.id),
      p.id,
    );
    assert.ok(g.trees.length >= 6, `${p.id} trees`);
    assert.ok(g.blocked(g.trees[0].n), `${p.id} tree collision`);
    assert.ok(!g.blocked(g.at(0, 4)), `${p.id} clear dock`);
    const lake = g.at(11, -18);
    assert.ok(g.height(lake) < -1, `${p.id} lake depth=${g.height(lake)}`);
    assert.ok(g.floor(g.at(0, 4)) > 1, `${p.id} dock elevation=${g.floor(g.at(0, 4))}`);
    const w = new Walker(g);
    w.reset(lake);
    for (let i = 0; i < 25; i++) w.step(1 / 60, 0, 0, false, false, true, false);
    assert.ok(w.wet && w.alt < -0.8, `${p.id} dive`);
    for (let i = 0; i < 65; i++) w.step(1 / 60, 0, 0, false, true, false, false);
    assert.ok(w.alt > -0.4, `${p.id} surface`);
    for (let i = 0; i < 64; i++) {
      const a = (i * Math.PI) / 32,
        n = new V(Math.sin(a), Math.cos(a), 0);
      assert.ok(Math.abs(g.height(n) - g.height(new V(n.x, n.y, 1e-8).normalize())) < 0.001, p.id);
    }
  }
});
test('low gravity increases jump height without changing the launch impulse', () => {
  const heights = planets.slice(0, 3).map((p) => {
    const w = new Walker(new PlanetSurface(p)),
      base = w.alt;
    let max = 0;
    for (let i = 0; i < 170; i++) {
      w.step(1 / 60, 0, 0, false, i === 0, false, false);
      max = Math.max(max, w.alt - base);
    }
    assert.ok(w.grounded);
    return max;
  });
  assert.ok(heights[2] > heights[0] && heights[0] > heights[1]);
});
test('legacy, malformed and merged star records preserve home progress', () => {
  const old = freshSave();
  delete old.starTravel;
  old.shards.push('kept');
  const data = migrateAndSanitizeSave(old).data;
  assert.deepEqual(data.starTravel, travelSave());
  const other = freshSave();
  other.starTravel = travelSave({
    last: 'sun',
    launched: true,
    visits: { sun: { version: 0, visits: 2, direction: [9, 0, 0] }, bad: { visits: 1 } },
  });
  const merged = mergeSaveData(data, other);
  assert.deepEqual(merged.starTravel!.visits.sun.direction, [0, 1, 0]);
  assert.equal(merged.starTravel!.launched, true);
  assert.equal(merged.starTravel!.last, 'sun');
  assert.ok(merged.shards.includes('kept'));
  assert.equal(Object.keys(merged.starTravel!.visits).length, 1);
});

test('bridge follows its tangent deck across the river and ends at the rail edges', () => {
  const g = new PlanetSurface(planets[1]),
    b = g.at(12, 0);
  for (const x of [-6, -3, 0, 3, 6]) {
    const ray = g
      .point(b, 1.905)
      .addScaledVector(new V(b.y, -b.x, 0), x)
      .normalize();
    assert.ok(Math.abs(g.point(ray, g.bridgeHeight(ray)).dot(b) - g.r - 1.905) < 1e-7);
  }
  for (const end of [-6.61, 6.61]) {
    const n = g
      .point(b, 1.905)
      .addScaledVector(new V(b.y, -b.x, 0), end)
      .normalize();
    const step = g.bridgeHeight(n) - g.height(n);
    assert.ok(step > 0.08 && step < 0.16);
  }
  assert.equal(g.bridgeHeight(g.at(12, 2)), -Infinity);
  assert.ok(g.floor(b) > g.height(b));
});

test('the same jump, double jump, glide and dash sequence works on each surface', () => {
  for (const p of planets.slice(0, 6)) {
    const w = new Walker(new PlanetSurface(p));
    for (let i = 0; i < 26; i++) w.step(1 / 60, 0, 0, false, [0, 5, 10].includes(i), false, false);
    assert.equal(w.jumps, 2);
    assert.ok(w.umbrella.open && w.umbrella.openAmount > 0);
    w.reset();
    w.dash();
    w.step(1 / 60, 1, 0, false, false, false, false);
    assert.ok(w.speed > 10 && !w.umbrella.open);
  }
});

test('holding jump on a planet summons an updraft and lifts only when Wind updraft is allowed', () => {
  const p = planets[0];
  const w = new Walker(new PlanetSurface(p));
  const startAlt = w.alt;
  // Non-wind slime (allowUpdraft = false) cannot trigger updraft umbrella flight by holding Space
  for (let i = 0; i < 65; i++) w.step(1 / 60, 0, 0, false, true, false, false, false);
  assert.equal(w.umbrella.updraft, false);
  assert.equal(w.umbrella.lifting, false);
  assert.equal(w.umbrella.open, false);

  // Wind slime (allowUpdraft = true) summons updraft, opens umbrella, and climbs upward
  w.reset();
  for (let i = 0; i < 65; i++) w.step(1 / 60, 0, 0, false, true, false, false, true);
  assert.equal(w.umbrella.open, true);
  assert.equal(w.umbrella.updraft, true);
  assert.equal(w.umbrella.lifting, true);
  assert.ok(w.alt > startAlt + 3.0, `expected upward umbrella flight, got alt ${w.alt} from ${startAlt}`);
  // Switching away from Wind mid-flight stops the updraft while keeping the glide open
  for (let i = 0; i < 15; i++) w.step(1 / 60, 0, 0, false, true, false, false, false);
  assert.equal(w.umbrella.open, true);
  assert.equal(w.umbrella.updraft, false);
  assert.equal(w.umbrella.lifting, false);
});

test('swimming towards a shallow bank recovers grounded movement', () => {
  for (const p of planets.slice(0, 3)) {
    const g = new PlanetSurface(p),
      w = new Walker(g);
    w.reset(g.at(12.6, 5));
    w.step(1 / 60, 0, 0, false, false, false, false);
    assert.ok(w.wet, p.id);
    for (let i = 0; i < 145; i++) w.step(1 / 60, -1, 0, false, false, false, false);
    assert.ok(!w.wet && w.grounded && w.alt > 0.4, p.id);
  }
});

test('spherical grass density decays monotonically without hard cutoff cliffs', () => {
  let prev = sphericalGrassDensity(0, 1, 0.22);
  assert.equal(prev, 1);
  for (let d = 5; d <= 160; d += 5) {
    const cur = sphericalGrassDensity(d, 1, 0.22);
    assert.ok(cur <= prev + 1e-9, `density increased at d=${d}`);
    assert.ok(prev - cur < 0.36, `hard cliff between ${d - 5}m and ${d}m`);
    assert.ok(cur >= 0.22 - 1e-9, `dropped below horizon carpet floor at d=${d}`);
    prev = cur;
  }
  assert.ok(sphericalGrassDensity(25, 0.25, 0.14) < sphericalGrassDensity(25, 1, 0.14));
});

test('horizon visibility keeps front and skyline patches while culling strict backside', () => {
  const r = 32;
  const cam = new V(0, r + 9, 0);
  assert.equal(isPatchHorizonVisible(new V(0, 1, 0), 10, r, cam), true);
  // Skyline hill patch near the limb stays visible so ridges never go bare
  assert.equal(isPatchHorizonVisible(new V(0.72, 0.69, 0).normalize(), 10, r, cam), true);
  // Opposite pole behind the sphere is culled
  assert.equal(isPatchHorizonVisible(new V(0, -1, 0), 10, r, cam), false);
});

test('spherical meadow motion parts grass while grounded, widens on spread, leaves trail, and releases in air/water', () => {
  const g = new PlanetSurface(planets[0]);
  const w = new Walker(g);
  const motion = new PlanetMeadowMotion();

  motion.update(1 / 60, w);
  const standR = motion.foot.w;
  assert.ok(standR > 0.5, 'standing on meadow should part grass');

  // Spreading widens parting radius
  for (let i = 0; i < 20; i++) {
    w.step(1 / 60, 0, 0, false, false, false, true);
    motion.update(1 / 60, w);
  }
  assert.ok(motion.foot.w > standR + 0.25, 'spreading should widen grass parting');

  // Moving leaves decaying trail prints behind
  for (let i = 0; i < 24; i++) {
    w.step(1 / 60, 1, 0, true, false, false, false);
    motion.update(1 / 60, w);
  }
  assert.ok(motion.trail[0].w > 0.1, 'walking should leave spring-back trail prints');

  // Jumping high releases foot contact
  w.step(1 / 60, 0, 0, false, true, false, false);
  for (let i = 0; i < 18; i++) {
    w.step(1 / 60, 0, 0, false, false, false, false);
    motion.update(1 / 60, w);
  }
  assert.ok(motion.foot.w < 0.05, 'jumping above meadow should release grass');

  // Swimming releases grass contact
  w.reset(g.at(11, -18));
  for (let i = 0; i < 12; i++) {
    w.step(1 / 60, 0, 0, false, false, false, false);
    motion.update(1 / 60, w);
  }
  assert.equal(motion.foot.w, 0);
});

test('planet trail element routing and spherical water ripple ring buffer behave consistently', () => {
  assert.equal(trailKindForElement(0, false), 'liquid');
  assert.equal(trailKindForElement(1, false), 'liquid');
  assert.equal(trailKindForElement(2, false), 'flame');
  assert.equal(trailKindForElement(3, false), 'volt');
  assert.equal(trailKindForElement(4, false), 'liquid');
  assert.equal(trailKindForElement(5, false), 'crater');
  assert.equal(trailKindForElement(2, false, true), 'liquid');

  const ripples = new PlanetWaterRipples();
  for (let i = 0; i < MAX_PLANET_RIPPLES + 4; i++) {
    ripples.emit(new V(i * 0.1, 1, 0), i * 0.2, 0.5);
  }
  assert.equal(ripples.count, MAX_PLANET_RIPPLES + 4);
  assert.ok(ripples.dirs.every((d) => Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-5));
  ripples.reset();
  assert.equal(ripples.count, 0);
  assert.equal(ripples.dirs[0].w, 0);
});

test('planet map pitch bounds open smoothly from walking clamp to full south-to-north globe orbit', () => {
  for (const p of planets) {
    const [walkMin, walkMax] = planetPitchBounds(8.7, p.radius);
    assert.ok(walkMin >= -0.29 && walkMin <= -0.27, `${p.id} walk min pitch`);
    assert.ok(walkMax >= 1.34 && walkMax <= 1.36, `${p.id} walk max pitch`);

    const [mapMin, mapMax] = planetPitchBounds(p.radius * 3.45, p.radius);
    assert.ok(mapMin <= -1.41, `${p.id} planet map should reach southern hemisphere`);
    assert.ok(mapMax >= 1.41, `${p.id} planet map should reach northern hemisphere`);

    let prevMin = walkMin;
    for (const mult of [0.5, 0.8, 1.1, 1.5, 2.2, 3.5]) {
      const [lo, hi] = planetPitchBounds(p.radius * mult, p.radius);
      assert.ok(lo <= prevMin + 1e-9 && hi >= walkMax - 1e-9);
      prevMin = lo;
    }
  }
});
