import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, mergeSaveData, migrateAndSanitizeSave } from '../src/game/save-codec';
import { BEACON_SHELLS, unlockBeacon } from '../src/life/shell-wallet';
import { ensureHome } from '../src/life/state';
import { atlasSave } from '../src/world-atlas/persistence/state';

test('lighting an island beacon pays only once and credits the wallet', () => {
  const save = freshSave();
  const lit = ensureHome(save.life).anchorsLit ??= [];
  lit.push('home/marsh');
  const coins = save.life.coins;
  assert.equal(unlockBeacon(save.life, lit, 'home/marsh'), false);
  assert.equal(unlockBeacon(save.life, lit, 'home/park'), true);
  assert.equal(unlockBeacon(save.life, lit, 'home/park'), false);
  assert.equal(save.life.coins, coins + BEACON_SHELLS);
  assert.equal(save.life.wallet?.todayBySource.anchor, BEACON_SHELLS);
  const reloaded = migrateAndSanitizeSave(JSON.parse(JSON.stringify(save))).data;
  assert.equal(unlockBeacon(reloaded.life, ensureHome(reloaded.life).anchorsLit!, 'home/park'), false);
});

test('saving from two tabs keeps both beacons and pays once per distinct unlock', () => {
  const local = freshSave();
  const incoming = structuredClone(local);
  const coins = local.life.coins;
  const atlas = incoming.worldAtlas = atlasSave();
  const key = 'world-slices/vol01/japan/shrine';
  unlockBeacon(local.life, ensureHome(local.life).anchorsLit ??= [], 'home/park');
  unlockBeacon(incoming.life, ensureHome(incoming.life).anchorsLit ??= [], 'home/park');
  unlockBeacon(incoming.life, atlas.lit, key);
  const merged = mergeSaveData(local, incoming);
  assert.ok(merged.worldAtlas?.lit.includes(key));
  assert.ok(ensureHome(merged.life).anchorsLit?.includes('home/park'));
  assert.equal(merged.life.coins, coins + 2 * BEACON_SHELLS);
  assert.equal(mergeSaveData(merged, incoming).life.coins, merged.life.coins);
});
