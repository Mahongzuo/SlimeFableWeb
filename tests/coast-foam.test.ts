import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BreakerSpray } from '../src/home/islands/glass/spray';
import { beijingSky } from '../src/home/climate';
import { anchorShade, finishes } from '../src/world-atlas/anchors/finishes';

test('spray batches carry the local crest distance, refresh on travel, and stop offshore', () => {
  const ocean = new THREE.Group();
  const spray = new BreakerSpray(ocean);
  const points = ocean.children[0] as THREE.Points;
  const camera = new THREE.Vector3(0, 5, 0);
  spray.sync(camera, 0, 1, 1, () => 0.75);
  const geo = points.geometry;
  assert.ok(geo.drawRange.count > 0);
  assert.equal(geo.attributes.shoreDistance.getX(geo.drawRange.count - 1), 0.75);
  camera.x += 40;
  spray.sync(camera, 1, 1, 1, () => 1.25);
  assert.equal(geo.attributes.shoreDistance.getX(0), 1.25);
  camera.x += 40;
  spray.sync(camera, 2, 1, 1, () => 8);
  assert.equal(geo.drawRange.count, 0);
  spray.dispose();
  assert.equal(ocean.children.length, 0);
});

test('anchor highlights adapt to both twilights, overcast skies and a forced night', () => {
  const shadeAt = (hour: number) => {
    const { daylight, twilight } = beijingSky(Date.UTC(2026, 11, 12, hour - 8));
    return anchorShade(daylight, twilight, 0.14);
  };
  assert.equal(shadeAt(12), 0);
  assert.ok(shadeAt(7) > 0.6 && shadeAt(17) > 0.6);
  assert.equal(shadeAt(22), 1);
  assert.equal(anchorShade(0, 0, 0), 1);
  assert.ok(anchorShade(1, 0, 1) > anchorShade(1, 0, 0.14));
  assert.equal(anchorShade(0.52, -0.83), anchorShade(0.52, 0.83));
});

test('each warp has independent light controls shared by all five finishes', () => {
  const main = finishes(THREE, '#73fafa', '#252849');
  const beacon = finishes(THREE, '#fecd88', '#325777');
  main.u.night.value = 1;
  main.u.flare.value = 1;
  for (const key of ['ivory', 'enamel', 'gold', 'gem', 'rune'] as const) {
    assert.equal(main[key].uniforms.night.value, 1);
    assert.equal(beacon[key].uniforms.night.value, 0);
    assert.equal(beacon[key].uniforms.flare.value, 0);
  }
});
