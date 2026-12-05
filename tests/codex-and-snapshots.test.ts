import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSave} from '../src/game/save-codec';
import {claimCodexMilestone, codexOverview} from '../src/life/codex';
import {
  buildAssetSummary,
  captureAutoBackup,
  deleteLayoutSnapshot,
  restoreLayoutSnapshot,
  saveLayoutSnapshot,
} from '../src/life/home-snapshots';
import {interactWildEncounter} from '../src/life/ranch';
import {cook, FIRE} from '../src/life/cooking';
import {cottageData, placeFurniture, sellFurniture} from '../src/home/homestead';
import {changeShells} from '../src/life/shell-wallet';
import {addItem, ensureHome, record} from '../src/life/state';

test('codex aggregates all 12 categories including marine, cooked foods and fixed ranch critter keys, and awards milestones once', () => {
  const save = freshSave();
  const life = save.life;

  // 1. Deep-sea marine persistence
  for (const id of ['clownfish', 'blue-tang', 'sea-turtle']) record(life, `marine-${id}`);
  // 2. Cooking food dex
  addItem(life, 'crop-corn', 2);
  assert.equal(cook(life, 'food-corn-roast', FIRE).ok, true);
  // 3. Ranch wild encounter maps to canonical critter-* dex keys
  addItem(life, 'crop-wheat', 1);
  addItem(life, 'crop-carrot', 1);
  addItem(life, 'crop-strawberry', 1);
  assert.equal(interactWildEncounter(life, 'e1', 'ranch-pheasant').tamed, true);
  assert.equal(interactWildEncounter(life, 'e2', 'ranch-hare').tamed, true);
  assert.equal(interactWildEncounter(life, 'e3', 'ranch-red-panda').tamed, true);
  assert.ok(life.dex['critter-golden-pheasant']);
  assert.ok(life.dex['critter-rabbit']);
  assert.ok(life.dex['critter-spirit-panda']);

  const ov = codexOverview(save);
  assert.equal(ov.categories.length, 12);
  assert.equal(ov.categories.find(c => c.id === 'space')?.total, 200);
  assert.equal(ov.categories.find(c => c.id === 'aliens')?.total, 90);
  assert.equal(ov.categories.find(c => c.id === 'marine')?.found, 3);
  assert.equal(ov.categories.find(c => c.id === 'food')?.found, 1);
  assert.equal(ov.categories.find(c => c.id === 'ranch')?.found, 3);

  const claim = claimCodexMilestone(save, 'marine-3');
  assert.equal(claim.ok, true);
  assert.equal(life.coins, claim.coins);
  assert.equal(claimCodexMilestone(save, 'marine-3').ok, false);
});

test('layout snapshots enforce strict shell conservation and cottage furniture refunds paid shells only', () => {
  const save = freshSave();
  const life = save.life;
  const home = ensureHome(life);
  changeShells(life, 100, 'earn', 'gate');

  // Capture empty auto-backup
  captureAutoBackup(life);

  // Place a 20-shell prop and save named snapshot
  changeShells(life, -20, 'spend', 'build');
  ensureHome(life).placed.push({id: 'p1', itemId: 'build-thatch', x: 12, y: 0, z: 55, yaw: 0, scale: 1, paidShells: 20});
  const saved = saveLayoutSnapshot(life, '江南初院');
  assert.equal(saved.ok, true);

  // Roll back to auto-backup -> refunds 20 shells back to 100
  const rb = restoreLayoutSnapshot(life, 'auto-backup');
  assert.equal(rb.ok, true);
  assert.equal(life.home!.placed.length, 0);
  assert.equal(life.coins, 100);

  // Restore saved snapshot -> charges 20 shells back to 80 (cannot duplicate shells!)
  const re = restoreLayoutSnapshot(life, saved.snapshot!.id);
  assert.equal(re.ok, true);
  assert.equal(life.home!.placed.length, 1);
  assert.equal(life.coins, 80);

  // Cottage furniture purchase records paidShells and sellFurniture refunds exact amount
  cottageData(life);
  assert.equal(placeFurniture(life, 'chair', 5, -4.5, 0), true);
  const bought = life.cottage!.furniture.at(-1)!;
  assert.equal(bought.paidShells, 9);
  assert.equal(life.coins, 71);
  assert.equal(sellFurniture(life, bought.id).refund, 9);
  assert.equal(life.coins, 80);
  // Starter bed has 0 paidShells -> 0 refund
  assert.equal(sellFurniture(life, 'bed').refund, 0);
  assert.equal(life.coins, 80);

  const summary = buildAssetSummary(life);
  assert.equal(summary.placedCount, 1);
  assert.equal(summary.investedShells, 20);
  assert.equal(summary.snapshotCount, 1);
  assert.equal(deleteLayoutSnapshot(life, saved.snapshot!.id), true);
});
