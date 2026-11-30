import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {
  SlashVfxSystem,
  SLASH_CONFIG,
  computeSwingTrajectory,
  ELEMENT_SLASH_STYLES,
} from '../src/slime/slash-vfx';
import {SkillVfxSystem, type SkillEffectCallbacks} from '../src/slime/skill-vfx';
import {LEGACY_SKILL_KITS,SKILL_KITS} from '../src/slime/skills';
import {DEFAULT_ELEMENT, ELEMENT_ORDER, elementForKey, elementShortcut, elements} from '../src/slime/elements';
import {Combat} from '../src/slime/combat';
import {VfxKit} from '../src/slime/vfx-kit';
import type {Vec} from '../src/slime/types';

test('water film composites over the scene and shares current sunlight with flowing water', () => {
  const sun = new THREE.DirectionalLight(0xffdfb7, 8);
  sun.position.set(4, 8, -2);
  const kit = new VfxKit(THREE, sun);
  const flow = kit.water();
  const film = kit.bubble();
  assert.equal(flow.blending, THREE.NormalBlending);
  assert.equal(film.blending, THREE.NormalBlending);
  assert.ok(flow.uniforms.uWaterSunDir.value.distanceTo(sun.position.clone().normalize()) < 1e-5);
  const daylight = flow.uniforms.uWaterSunPower.value;

  sun.target.position.set(4, 0, -2);
  sun.color.set(0x90afff);
  sun.intensity = 0.2;
  kit.syncWaterLight();
  for (const mat of [flow, film]) {
    assert.deepEqual(mat.uniforms.uWaterSunDir.value.toArray(), [0, 1, 0]);
    assert.ok(mat.uniforms.uWaterSunColor.value.equals(sun.color));
    assert.ok(mat.uniforms.uWaterSunPower.value < daylight);
  }
  kit.dispose();
});

test('default slime element is Wind (1) and Physical trail is parallax crater', () => {
  assert.equal(DEFAULT_ELEMENT, 1, 'default element must be Wind (1)');
  assert.equal(elements[DEFAULT_ELEMENT].name, '风');
  assert.deepEqual(ELEMENT_ORDER.map(id=>elements[id].name), ['风','火','水','雷','物','暗']);
  for(const [i,id] of ELEMENT_ORDER.entries()){
    assert.equal(elementForKey('Digit'+(i+1)),id);
    assert.equal(elementShortcut(id),i+1);
  }
  assert.equal(elementForKey('Digit8'),undefined);
  assert.equal(elements[5].trail, '重压砸坑');

  const combat = new Combat([]);
  assert.equal(combat.element, 1, 'Combat must initialize to Wind (1)');

  const wetSrc = readFileSync(new URL('../src/slime/wet-film.ts', import.meta.url), 'utf8');
  assert.match(wetSrc, /if\s*\(\s*element\s*===\s*5\s*\)\s*return/, 'Physical slime must not spawn water bubbles');
  assert.match(wetSrc, /craterSample/, 'wet-film.ts must implement Steep POM crater heightfield');
  assert.match(wetSrc, /voronoiEdge/, 'wet-film.ts must carve Voronoi radial fracture cracks');
});

const SWING_RIBBON_VERTS = (SLASH_CONFIG.segments + 1) * 2;

/** Visible meshes under the slash root: swing ribbons, and everything else keyed by the first uniforms of its shader. */
function surveySwing(scene: THREE.Scene) {
  const root = scene.getObjectByName('slime-slash-vfx')!;
  let ribbons = 0, opaque = 0;
  const forms: string[] = [];
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const pos = o.geometry.attributes.position.array as Float32Array;
    for (let k = 0; k < pos.length; k++) assert.ok(Number.isFinite(pos[k]), 'swing geometry must stay finite');
    if (o.geometry.attributes.position.count === SWING_RIBBON_VERTS) { ribbons++; return; }
    forms.push(Object.keys(o.material.uniforms ?? {}).slice(0, 4).join('+'));
    if (o.material.depthWrite && !o.material.transparent) opaque++;
  });
  return {ribbons, opaque, forms};
}

test('normal attacks: Water, Fire, Dark and Physical have their own bodies; only Wind and Volt swing arc ribbons', () => {
  assert.equal(ELEMENT_SLASH_STYLES.length, 6);
  assert.ok(SLASH_CONFIG.segments >= 60, 'slash ribbons must use >= 60 segments for crisp curves');

  const choreography = new Set<string>();
  for (let el = 0; el < 6; el++) {
    choreography.add([0, 1, 2, 3].map(c => {
      const t = computeSwingTrajectory(c, el);
      return `${t.startYawDeg},${t.endYawDeg},${t.startPitchDeg},${t.endPitchDeg},${t.secondary ? `${t.secondary.startYawDeg},${t.secondary.endYawDeg},${t.secondary.delay}` : 'none'}`;
    }).join('|'));
  }
  assert.equal(choreography.size, 6, 'all 6 elements must have unique 4-hit combo choreography');

  const primaryForm: string[] = [];
  for (let el = 0; el < 6; el++) {
    const perHit = new Set<string>();
    for (let c = 0; c < 4; c++) {
      const scene = new THREE.Scene();
      const slash = new SlashVfxSystem({THREE, scene});
      slash.playSwing(el, c, [0, 0, 0], [0, 0, -1], 0.28);
      // Sampled just past the impact frame, which is when every part of a form is on screen.
      for (let k = 0; k < 8; k++) slash.update(0.02, k * 0.02, [0, 0, 0]);
      assert.ok(slash.activeSwings > 0, `element ${el} hit ${c} must still be playing mid-swing`);
      const seen = surveySwing(scene);
      if (el === 1 || el === 3) assert.ok(seen.ribbons > 0, `element ${el} keeps its arc ribbons`);
      else assert.equal(seen.ribbons, 0, `element ${el} hit ${c} must not fall back to a recoloured arc ribbon`);
      if (el === 1) {
        assert.equal(seen.ribbons, c === 3 ? 4 : 2, 'the first three Wind hits use one ribbon with two materials');
        assert.equal(seen.forms.length, c === 3 ? 2 : 0, 'Wind keeps the finisher ring and glint without a cyclone');
      } else if (el !== 3) assert.ok(seen.forms.length > 0, `element ${el} hit ${c} must build its own form meshes`);
      // Stone is the one element that is solid: opaque and depth-writing instead of a blended glow.
      if (el === 5) assert.ok(seen.opaque > 0, `Physical hit ${c} must contain opaque rock`);
      else assert.equal(seen.opaque, 0, `element ${el} hit ${c} must not contain opaque meshes`);
      perHit.add(`${seen.forms.length}:${[...new Set(seen.forms)].sort().join('|')}`);
      if (c === 0) primaryForm[el] = seen.forms[0] ?? 'ribbon';
      for (let k = 0; k < 40; k++) slash.update(0.02, 1 + k * 0.02, [0, 0, 0]);
      assert.equal(slash.activeSwings, 0, `element ${el} hit ${c} must finish and release its meshes`);
      slash.dispose();
    }
    if (el !== 1 && el !== 3) assert.ok(perHit.size >= 3, `element ${el} must vary its build across the four hits, saw ${perHit.size}`);
  }
  assert.equal(new Set(primaryForm).size, 6, `each element's opening hit must use a different shader family: ${primaryForm.join(' / ')}`);
});

test('skills: every element uses three different mechanics, and the bodies are built from element-specific forms', () => {
  const mkCb = (hits: {center: Vec; def: any; burst: boolean}[] = []): SkillEffectCallbacks => ({
    getTargetPositions: (): Vec[] => [[0, 0, -4], [2.2, 0, -4.5]],
    sampleTerrain: () => 0,
    onSkillHitArea: (center, def, burst) => { hits.push({center: [...center], def, burst: !!burst}); },
    onSpawnBurst: () => {},
  });

  // 1. No mechanic is reused inside a kit, and none is shared between elements.
  const owner = new Map<string, number>();
  for (let el = 0; el < 6; el++) {
    const kit = SKILL_KITS[el];
    assert.equal(new Set([kit.E.archetype, kit.R.archetype, kit.Q.archetype]).size, 3, `element ${el} must not repeat a mechanic`);
    for (const def of Object.values(kit)) {
      // Water E and Fire E are both shots; they differ in body and impact, checked below.
      if (def.archetype === 'projectile') continue;
      assert.ok(!owner.has(def.archetype) || owner.get(def.archetype) === el, `${def.name} shares "${def.archetype}" with element ${owner.get(def.archetype)}`);
      owner.set(def.archetype, el);
    }
  }

  // 2. Volt E / R / Q use 3D ribbon meshes, zero 1px THREE.Line objects.
  {
    const scene = new THREE.Scene();
    const vfx = new SkillVfxSystem({THREE, scene});
    const cb = mkCb();
    vfx.triggerSkill(SKILL_KITS[3].E, [0, 0, 0], [0, 0, -1], cb);
    vfx.triggerSkill(SKILL_KITS[3].R, [0, 0, 0], [0, 0, -1], cb);
    vfx.triggerSkill(SKILL_KITS[3].Q, [0, 0, 0], [0, 0, -1], cb);
    vfx.update(0.1, cb);
    let lineCount = 0;
    let meshCount = 0;
    vfx.root.traverse((o: any) => {
      if (o.isLine) lineCount++;
      if (o.isMesh) meshCount++;
    });
    assert.equal(lineCount, 0, 'Volt skills must not use 1px THREE.Line');
    assert.ok(meshCount >= 10, 'Volt skills must build 3D plasma bolt ribbon meshes');
    vfx.dispose();
  }

  // 3. Each skill is cast alone: what it builds, when it lands, and that it cleans up after itself.
  const builds = new Map<string, string>();
  for (let el = 0; el < 6; el++) {
    for (const def of Object.values(LEGACY_SKILL_KITS[el])) {
      const scene = new THREE.Scene();
      const vfx = new SkillVfxSystem({THREE, scene});
      const hits: {center: Vec; def: any; burst: boolean}[] = [];
      const cb = mkCb(hits);
      vfx.triggerSkill(def, [0, 0, 0], [0, 0, -1], cb);
      const families = new Set<string>();
      let peak = 0, opaque = 0;
      for (let step = 0; step < 150; step++) {
        vfx.update(1 / 30, cb);
        let count = 0;
        vfx.root.traverse((o: any) => {
          if (!o.isMesh) return;
          count++;
          families.add(Object.keys(o.material.uniforms ?? {}).slice(0, 4).join('+'));
          if (o.material.depthWrite && !o.material.transparent) opaque++;
          for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z, o.rotation.x, o.rotation.y]) {
            assert.ok(Number.isFinite(v), `${def.name} must keep finite transforms`);
          }
        });
        peak = Math.max(peak, count);
      }
      assert.ok(peak >= 3, `${def.name} must build a 3D body, peak mesh count ${peak}`);
      assert.ok(hits.length > 0, `${def.name} must land at least one hit`);
      for (const hit of hits) {
        assert.ok(hit.center.every(Number.isFinite) && hit.def.damage > 0 && hit.def.radius > 0, `${def.name} hit must be well-formed`);
      }
      if (def.slot === 'Q' && el !== 1) assert.ok(hits.some(hit => hit.burst), `${def.name} must flag its burst hit`);
      if (el === 5) assert.ok(opaque > 0, `${def.name} must contain opaque rock`);
      assert.equal(vfx.activeCount, 0, `${def.name} must release everything within 5 seconds`);
      builds.set(def.name, [...families].sort().join('|'));
      vfx.dispose();
    }
  }
  assert.equal(builds.size, 18);
  assert.ok(new Set(builds.values()).size >= 14, `skills must not converge on one mesh recipe: ${[...builds].map(([name, sig]) => `${name}=${sig}`).join('  ')}`);
  assert.notEqual(builds.get(SKILL_KITS[0].E.name), builds.get(SKILL_KITS[2].E.name), 'Water E and Fire E must not share a body');

  // 4. Dark E runs along the ground and only bites once it arrives.
  {
    const scene = new THREE.Scene();
    const vfx = new SkillVfxSystem({THREE, scene});
    const hits: {center: Vec; def: any; burst: boolean}[] = [];
    const cb = mkCb(hits);
    vfx.triggerSkill(SKILL_KITS[4].E, [0, 0, 0], [0, 0, -1], cb, [0, 0, -4]);
    vfx.update(1 / 30, cb);
    assert.equal(hits.length, 0, 'Dark E must not hit on the cast frame');
    for (let step = 0; step < 60; step++) vfx.update(1 / 30, cb);
    assert.equal(hits.length, 1, 'Dark E lands exactly once');
    assert.deepEqual(hits[0].center, [0, 0, -4]);
    vfx.dispose();
  }

  // 5. All 6 home dashes + all 18 skills + all 24 normal swings at once: diverse particles and clean disposal.
  const scene = new THREE.Scene();
  const slash = new SlashVfxSystem({THREE, scene});
  const skill = new SkillVfxSystem({THREE, scene});
  const cb = mkCb();
  for (let el = 0; el < 6; el++) {
    skill.spawnHomeDashFx([0, 0, 0], [0, 0, -1], el);
    for (let c = 0; c < 4; c++) {
      slash.playSwing(el, c, [0, 0, 0], [0, 0, -1], 0.24);
      slash.update(0.04, c * 0.1 + el);
    }
    for (const def of Object.values(LEGACY_SKILL_KITS[el])) {
      skill.triggerSkill(def, [0, 0, 0], [0, 0, -1], cb);
    }
  }
  for (let step = 0; step < 30; step++) {
    slash.update(1 / 30, step / 30);
    skill.update(1 / 30, cb);
  }

  const shapesSeen = new Set<number>();
  const pts = skill.root.getObjectByName('slime-niagara-particles') as THREE.Points;
  const shapeAttr = pts.geometry.getAttribute('aShape') as THREE.BufferAttribute;
  const alphaAttr = pts.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
  for (let i = 0; i < shapeAttr.count; i++) {
    if (alphaAttr.array[i] > 0.01) shapesSeen.add(Math.round(shapeAttr.array[i]));
  }
  assert.ok(shapesSeen.size >= 5, `expected diverse particle shapes across 6 elements, saw ${[...shapesSeen].join(',')}`);

  slash.dispose();
  skill.dispose();
  assert.equal(slash.activeSwings, 0);
  assert.equal(skill.activeCount, 0);
});

import {SpellPress} from '../src/magic/spell-controls';

test('home magic gesture separates taps, holds and pointer cancellation across frame rates',()=>{
  const events:string[]=[];
  const press=new SpellPress((el,phase)=>events.push(el+'-'+phase),()=>events.push('tap'));
  press.begin(1,2,0);press.end(1,279);
  press.begin(2,0,300);press.end(88,400);press.step(580,.03);press.end(2,680);
  press.begin(7,5,700);press.step(990,.02);press.cancel(7);press.end(7,1210);
  press.begin(8,1,1300);press.cancel();press.end(8,1620);
  // Even when the GPU missed the threshold frame a long press never leaks a normal attack.
  press.begin(9,3,1700);press.end(9,2100);
  assert.deepEqual(events,['tap','0-start','0-hold','0-release','5-start','5-hold','5-cancel','3-start','3-release']);
});

test('home and combat RPG share six distinct ultimates and reslotted R skills',()=>{
  assert.deepEqual(SKILL_KITS.map(kit=>kit.Q.archetype),['time_stop','twister','blast','storm','singularity','cleave']);
  assert.deepEqual(SKILL_KITS.map(kit=>kit.R.archetype),['ring','boomerang','eruption','chain','rend','fissure']);
  for(const kit of SKILL_KITS){
    assert.equal(kit.R.slot,'R');assert.equal(kit.R.energyCost,0);assert.equal(kit.Q.slot,'Q');assert.equal(kit.Q.energyCost,100);
  }
});
