import test from 'node:test';
import assert from 'node:assert/strict';
import {SoftMechanics} from '../src/slime/soft-mechanics';
import {MobileBody} from '../src/slime/mobile-body';
import {SlimeSolver} from '../src/slime/solver';
import {SurfaceBuilder} from '../src/slime/surface';
import {idlePose, type FrameInput} from '../src/slime/types';

function makeInput(spread: number): FrameInput {
  return {
    anchor: [0, 0, 0],
    velocity: [0, 0, 0],
    forward: [0, 0, -1],
    spread,
    grounded: true,
    recalling: false,
    impact: 0,
    pose: idlePose(),
    dt: 1 / 60,
    quality: 'balanced',
    commands: [],
    generation: 1,
    shapeBlend: 1,
  };
}

test('M4: Desktop PBF (SlimeSolver) and MobileBody produce consistent SoftState compression & elastic jump', () => {
  // Desktop PBF path
  const solver = new SlimeSolver([0, 0, 0]);
  const surf = new SurfaceBuilder();
  const deskSoft = new SoftMechanics();
  for (let i = 0; i < 24; i++) {
    const inp = makeInput(1);
    solver.step(1 / 60, inp);
    const frame = surf.build(solver, 'balanced');
    deskSoft.step(1 / 60, frame, 1, true, 0);
  }

  // Mobile path
  const mob = new MobileBody();
  const mobSoft = new SoftMechanics();
  for (let i = 0; i < 24; i++) {
    const frame = mob.frame(makeInput(1));
    mobSoft.step(1 / 60, frame, 1, true, 0);
  }

  assert.ok(deskSoft.compression >= 0.7, `desktop PBF compression ${deskSoft.compression} should be high when spread`);
  assert.ok(mobSoft.compression >= 0.7, `mobile compression ${mobSoft.compression} should be high when spread`);
  assert.equal(deskSoft.damageReduction(), 0.4);
  assert.equal(mobSoft.damageReduction(), 0.4);
  assert.equal(deskSoft.sweepRadius, 3.6);
  assert.equal(mobSoft.sweepRadius, 3.6);

  const deskJump = deskSoft.consumeElasticJump();
  const mobJump = mobSoft.consumeElasticJump();
  assert.ok(deskJump.multiplier >= 1.3 && deskJump.shockwave);
  assert.ok(mobJump.multiplier >= 1.3 && mobJump.shockwave);
});

test('M4: Landing rebound, Gel Absorb/Spit, and Clone Trampoline bounce work cleanly', () => {
  const soft = new SoftMechanics();
  soft.onLand(6.5);
  const rebound = soft.consumeElasticJump();
  assert.ok(rebound.multiplier > 1.15 && rebound.shockwave);

  soft.absorbOrb(2, 1.2);
  assert.equal(soft.hasAbsorbed, true);
  const core = soft.consumeSpit();
  assert.equal(core?.element, 2);
  assert.equal(soft.hasAbsorbed, false);

  const bounced = soft.checkCloneBounce([1, 0.4, 2], -1.5, [
    {id: 1, phase: 'active', center: [1.1, 0.2, 2.0], radius: 0.24, age: 0.5, mergeProgress: 0},
  ]);
  assert.ok(bounced !== null);
  // Cooldown prevents double bounce on the immediate next frame
  assert.equal(soft.checkCloneBounce([1, 0.4, 2], -1.5, [
    {id: 1, phase: 'active', center: [1.1, 0.2, 2.0], radius: 0.24, age: 0.5, mergeProgress: 0},
  ]), null);
});
