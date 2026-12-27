import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { HomeClimate } from '../src/home/climate';
import { ecologyCatalog, ecologyById } from '../src/home/ecology/catalog';
import { HABITAT_SPECIES } from '../src/life/habitat';
import { RANCH_SPECIES } from '../src/life/ranch';
import { hasAnimalRule, activeAnimal, animalRule, field, syncField } from '../src/home/ecology/seasons';
import { guests } from '../src/home/ecology/guests';
import { guestModel } from '../src/home/ecology/guest-model';
import { fixedHabitat, perchPose, habitat } from '../src/home/ecology/guest-habitat';
import { FourBehavior } from '../src/home/ecology/four-behavior';
import { islandActive } from '../src/home/islands/glass/holiday/wild';
import { CRITTER_KINDS } from '../src/life/critters';

test('every observed, wild, visiting and encounter species has a rule', () => {
  for (const s of [...ecologyCatalog, ...CRITTER_KINDS, ...HABITAT_SPECIES, ...RANCH_SPECIES])
    assert.ok(hasAnimalRule(s.id), s.id);
});
const insects =
  'ladybug butterfly bee dragonfly ant grasshopper praying-mantis firefly cicada house-fly beetle stag-beetle wasp rhinoceros-beetle water-strider whirligig-beetle hawk-moth citrus-swallowtail katydid stick-insect'.split(
    ' ',
  );
test('96 weather, clock and season combinations, all guest windows reachable, no winter insects', () => {
  const seen = new Set<string>();
  for (const season of [0, 1, 2, 3])
    for (const weather of ['clear', 'cloudy', 'mist', 'rain', 'rainbow', 'snow'] as const)
      for (const hour of [5, 12, 18, 21]) {
        const now = Date.UTC(2026, 3 + season * 3, 15, 6),
          c = new HomeClimate(now);
        c.setTime(hour * 60);
        c.mode = weather;
        c.update(180, now);
        syncField(c, now);
        c.update(184, now);
        syncField(c, now);
        assert.equal(field.season, season);
        assert.equal(field.hour, hour);
        assert.ok(Array.from({ length: 8 }, (_, i) => i).filter(islandActive).length >= 3);
        for (const s of ecologyCatalog) if (activeAnimal(s.id)) seen.add(s.id);
        if (season === 3 || weather === 'snow') {
          for (const id of [
            ...insects,
            'frog',
            'visitor-frog',
            'newt',
            'dragonfly-darter',
            'hedgehog',
            'american-bullfrog',
          ])
            assert.equal(activeAnimal(id), false, id);
          assert.ok(activeAnimal('dog'));
        }
        if (weather === 'rain') assert.ok(!activeAnimal('butterfly'));
        if (season === 3) assert.ok(activeAnimal('mountain-hare'));
      }
  assert.deepEqual(
    ecologyCatalog.filter((s) => !seen.has(s.id)).map((s) => s.id),
    [],
  );
  for (const c of CRITTER_KINDS) assert.equal(animalRule(c.id), animalRule(c.id.slice(8)));
  for (const id of ['ladybug', 'firefly', 'dragonfly'])
    assert.ok(ecologyById.get(id)?.legacy.includes('critter-' + id));
});
test('manual summer snowfall, residual cover, interrupted thaw and automatic weather', () => {
  const now = Date.UTC(2026, 6, 15, 3),
    c = new HomeClimate(now);
  c.setTime(780);
  c.mode = 'snow';
  c.update(120, now);
  syncField(c, now);
  assert.equal(activeAnimal('critter-ladybug'), false);
  c.mode = 'clear';
  c.update(137, now);
  syncField(c, now);
  assert.ok(c.weather.cover > 0.1 && field.snow);
  c.update(480, now);
  syncField(c, now);
  assert.ok(field.snow);
  c.mode = 'snow';
  c.update(481, now);
  syncField(c, now);
  assert.ok(field.snow);
  c.mode = 'clear';
  c.update(740, now);
  syncField(c, now);
  c.update(743, now);
  syncField(c, now);
  assert.ok(activeAnimal('ladybug'));
  c.mode = 'auto';
  c.update(780, Date.UTC(2026, 11, 25));
  syncField(c, Date.UTC(2026, 11, 25));
  assert.ok(!activeAnimal('ladybug'));
});
test('16 independent rigs, batched skin, real motion, lodging and release for both detail levels', () => {
  assert.equal(guests.length, 16);
  for (const s of guests)
    for (const far of [false, true]) {
      const m = guestModel(s, far, 1),
        skin = m.root.getObjectByName('living-batch') as T.SkinnedMesh;
      assert.equal(m.detailed, !far);
      assert.ok(skin?.isSkinnedMesh && skin.skeleton.bones.length > 8, s.id);
      assert.equal(m.root.getObjectsByProperty('visible', true).filter((o: any) => o.isMesh).length, 1);
      const state = new FourBehavior(s, { x: 0, y: 0, z: 0 }, 0.2);
      const poses = new Set<string>();
      for (let j = 0; j < 48; j++) {
        const t = j * 0.11,
          pos: [number, number, number] = [j < 28 ? 3 : 0.6, 0.2, 0];
        if (fixedHabitat(s.id)) perchPose(state, t, pos, 0, 0.11, 0, 0, 0);
        else state.plan(m.root.position, 0, pos, t, 0.11);
        state.moved(0.02, 0, 0.11);
        m.update(0.11, t, true, state);
        m.root.updateMatrixWorld(true);
        skin.skeleton.update();
        assert.ok(skin.skeleton.boneMatrices.every(Number.isFinite), s.id);
        poses.add(
          Array.from(skin.skeleton.boneMatrices)
            .map((v) => v.toFixed(3))
            .join(','),
        );
      }
      assert.ok(poses.size > 40, s.id);
      let disposed = false;
      skin.geometry.addEventListener('dispose', () => (disposed = true));
      m.dispose();
      assert.ok(disposed && m.root.children.length === 0);
      if (fixedHabitat(s.id)) {
        const support = habitat(s.id, 1);
        assert.equal(support.root.children.length, 1, s.id);
        assert.ok(support.root.getObjectByName('living-batch'), s.id);
        support.dispose();
      }
    }
});
