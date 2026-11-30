import test from 'node:test';
import assert from 'node:assert/strict';
import {BACKUP_KEY, SAVE_KEY, Save} from '../src/game/save';
import {mergeSaveData, migrateAndSanitizeSave, parseImportEnvelope} from '../src/game/save-codec';
import {changeShells, walletSummary} from '../src/life/shell-wallet';
import {BuildHistory} from '../src/home/build-history';
import {ensureDailyRoutine, recordRoutineAction} from '../src/life/daily-routine';
import {ensureHome, freshLife} from '../src/life/state';

function withMockStorage(fn: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
    },
  });
  try {
    fn(store);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
}

test('v1 save migrates cleanly to v2, sanitizes broken fields, compacts strokes and backfills legacy critter keys', () => {
  const legacyV1 = {
    v: 1,
    quality: 'balanced',
    selectedDay: '1015',
    completed: ['1015-2003', '1015-2003'],
    souvenirs: ['1015-2003'],
    life: {
      coins: 42.9,
      bag: {'crop-radish': 3, 'bad-neg': -2},
      dex: {'critter-pheasant': {n: 1, first: 1000}},
      plots: {},
      records: {},
      home: {
        placed: [],
        paving: [],
        expansions: [],
        strokes: [{id: 's1', type: 'river', w: 2.34567, p: [[1.12345, -3.98765]]}],
        ranch: {animals: [], discovered: ['ranch-hare', 'ranch-red-panda'], claimedEncounters: []},
      },
    },
  };
  const {data, migrated} = migrateAndSanitizeSave(legacyV1, 5000);
  assert.equal(migrated, true);
  assert.equal(data.v, 2);
  assert.equal(data.quality, 'medium');
  assert.deepEqual(data.completed, ['1015-2003']);
  assert.equal(data.life.coins, 42);
  assert.equal(data.life.bag['bad-neg'], undefined);
  assert.ok(data.life.dex['critter-golden-pheasant']);
  assert.ok(data.life.dex['critter-rabbit']);
  assert.ok(data.life.dex['critter-spirit-panda']);
  assert.deepEqual(data.life.home?.strokes?.[0].p[0], [1.12, -3.99]);
  assert.equal(data.life.home?.strokes?.[0].w, 2.35);
});

test('corrupt primary save recovers automatically from rolling backup key', () => {
  withMockStorage(store => {
    const first = new Save();
    changeShells(first.data.life, 66, 'earn', 'farm');
    first.add('souvenirs', '1015-2003');
    // Write a second time so BACKUP_KEY receives a valid previous snapshot
    changeShells(first.data.life, 10, 'earn', 'fish');
    first.write();
    assert.ok(store.has(BACKUP_KEY));

    // Corrupt primary key
    store.set(SAVE_KEY, '{"v":2,"truncated":');
    const recovered = new Save();
    assert.equal(recovered.recoveredFromBackup, true);
    assert.ok(recovered.data.souvenirs.includes('1015-2003'));
    assert.equal(recovered.data.life.coins, 66);
  });
});

test('cross-tab merge preserves level completion and gate shells while keeping Home changes', () => {
  withMockStorage(() => {
    const homeTab = new Save();
    homeTab.write();

    // Level tab opens independently, completes a gate and writes a higher revision
    const levelTab = new Save();
    levelTab.add('completed', '1015-2003');
    levelTab.add('souvenirs', '1015-2003');
    levelTab.data.life.records['1015-match-daily-score'] = 12340;
    levelTab.write();

    // Home tab modifies its own farm/bag and writes without knowing levelTab wrote
    homeTab.data.life.bag['crop-tomato'] = 5;
    homeTab.write();

    const finalRead = new Save();
    assert.equal(finalRead.data.life.bag['crop-tomato'], 5);
    assert.ok(finalRead.data.completed.includes('1015-2003'));
    assert.ok(finalRead.data.souvenirs.includes('1015-2003'));
    assert.equal(finalRead.data.life.records['1015-match-daily-score'], 12340);
    assert.equal(finalRead.data.life.coins, 8);
  });
});

test('exportEnvelope & importEnvelope roundtrip save + audio preferences and reject malformed files', () => {
  withMockStorage(store => {
    store.set('slimefable.sound.v1', '{"music":0.4}');
    const save = new Save();
    changeShells(save.data.life, 95, 'earn', 'sport');
    save.add('completed', '0101-1864');
    const json = JSON.stringify(save.exportEnvelope());

    assert.equal(parseImportEnvelope('{bad json').ok, false);
    assert.equal(parseImportEnvelope('{"hello":"world"}').ok, false);

    save.reset();
    assert.equal(save.data.life.coins, 0);
    assert.equal(save.data.completed.length, 0);

    const imp = save.importEnvelope(json);
    assert.equal(imp.ok, true);
    assert.equal(save.data.life.coins, 103); // 95 + 8 gate first win
    assert.ok(save.data.completed.includes('0101-1864'));
    assert.equal(store.get('slimefable.sound.v1'), '{"music":0.4}');
  });
});

test('shell ledger tracks daily earnings/spending by source and build undo does not erase daily routine', () => {
  const life = freshLife();
  const day = '2026-11-30';
  const ts = Date.parse('2026-11-30T10:00:00+08:00');
  changeShells(life, 30, 'earn', 'sport', ts);
  changeShells(life, 15, 'earn', 'request', ts + 1000);
  changeShells(life, -12, 'spend', 'build', ts + 2000);
  const sum = walletSummary(life, day);
  assert.equal(sum.coins, 33);
  assert.equal(sum.todayEarned, 45);
  assert.equal(sum.todaySpent, 12);
  assert.equal(sum.topSources[0].source, 'sport');
  assert.equal(sum.topSources[0].amount, 30);

  // BuildHistory undo must keep completed daily routine intact
  const hist = new BuildHistory();
  const routine = ensureDailyRoutine(life, day);
  const before = hist.begin(life);
  ensureHome(life).placed.push({id: 'p1', itemId: 'build-thatch', x: 10, y: 0, z: 50, yaw: 0, scale: 1, paidShells: 10});
  recordRoutineAction(life, routine.tasks[0].kind, routine.tasks[0].target, day);
  assert.equal(life.dailyRoutine?.tasks[0].done, true);
  hist.commit(life, before);
  assert.equal(hist.restore(life, false), true);
  assert.equal(ensureHome(life).placed.length, 0);
  assert.equal(life.dailyRoutine?.tasks[0].done, true);
});

test('mergeSaveData handles minimum-time records and match-3 rolling rounds properly', () => {
  const a = migrateAndSanitizeSave({v: 2, life: {records: {'park-rings': 18500, '0101-match-daily-round': 2, '0101-match-daily-round-2': 500}}}).data;
  const b = migrateAndSanitizeSave({v: 2, life: {records: {'park-rings': 15200, '0101-match-daily-round': 3, '0101-match-daily-round-3': 920}}}).data;
  const m = mergeSaveData(a, b);
  assert.equal(m.life.records['park-rings'], 15200);
  assert.equal(m.life.records['0101-match-daily-round'], 3);
  assert.equal(m.life.records['0101-match-daily-round-3'], 920);
});
