import {yardPaid} from '../home/studio/courtyard';
import {safeLayout} from '../meadow/life';
import {BUILD_ITEMS} from '../home/build-catalog';
import {cottageData} from '../home/homestead';
import {VOXEL_ITEMS} from '../home/voxel-catalog';
import {changeShells} from './shell-wallet';
import {ensureHome, type HomeLayoutSnapshot, type LifeData} from './state';

export const MAX_LAYOUT_SNAPSHOTS = 3;

function layoutPaidShells(snap: Pick<HomeLayoutSnapshot, 'placed' | 'voxels' | 'strokes'>): number {
  let total = yardPaid(snap.strokes??[]);
  for (const p of snap.placed) {
    total += p.paidShells ?? BUILD_ITEMS[p.itemId]?.price ?? 0;
  }
  for (const v of snap.voxels) {
    total += v.paidShells ?? VOXEL_ITEMS[v.blockId]?.price ?? 0;
  }
  return Math.max(0, Math.round(total));
}

function makeSnapshot(home: ReturnType<typeof ensureHome>, id: string, name: string, now = Date.now()): HomeLayoutSnapshot {
  return {
    id,
    name,
    savedAt: now,
    placed: structuredClone(home.placed),
    paving: structuredClone(home.paving),
    strokes: structuredClone(home.strokes ?? []),
    voxels: structuredClone(home.voxels ?? []),
    souvenirSlots: structuredClone(home.souvenirSlots),
  };
}

/** Captures an automatic rollback point right when the player enters Build Mode. */
export function captureAutoBackup(life: LifeData, now = Date.now()): HomeLayoutSnapshot {
  const home = ensureHome(life);
  const snap = makeSnapshot(home, 'auto-backup', '本次进入建造前', now);
  home.autoBackup = snap;
  return snap;
}

/** Saves a named manual layout snapshot (up to MAX_LAYOUT_SNAPSHOTS). */
export function saveLayoutSnapshot(
  life: LifeData,
  name: string,
  now = Date.now(),
): {ok: boolean; snapshot?: HomeLayoutSnapshot; reason?: string} {
  const home = ensureHome(life);
  const cleanName = name.trim().slice(0, 18) || `方案 ${(home.snapshots?.length ?? 0) + 1}`;
  home.snapshots ??= [];
  const existingIdx = home.snapshots.findIndex(s => s.name === cleanName);
  const snap = makeSnapshot(home, existingIdx >= 0 ? home.snapshots[existingIdx].id : `snap-${now.toString(36)}`, cleanName, now);
  if (existingIdx >= 0) {
    home.snapshots[existingIdx] = snap;
  } else if (home.snapshots.length >= MAX_LAYOUT_SNAPSHOTS) {
    home.snapshots.shift();
    home.snapshots.push(snap);
  } else {
    home.snapshots.push(snap);
  }
  return {ok: true, snapshot: snap};
}

export function deleteLayoutSnapshot(life: LifeData, id: string): boolean {
  const home = ensureHome(life);
  if (!home.snapshots) return false;
  const idx = home.snapshots.findIndex(s => s.id === id);
  if (idx < 0) return false;
  home.snapshots.splice(idx, 1);
  return true;
}

/**
 * Restores a layout snapshot with strict economic conservation:
 * settles the net paidShells difference between the target snapshot and the current layout
 * so snapshots can never be exploited to duplicate shells.
 */
export function restoreLayoutSnapshot(
  life: LifeData,
  id: string,
): {ok: boolean; netShells: number; name?: string; reason?: string} {
  const home = ensureHome(life);
  const target = id === 'auto-backup' ? home.autoBackup : home.snapshots?.find(s => s.id === id);
  if (!target) return {ok: false, netShells: 0, reason: '未找到该布局快照'};

  if(!safeLayout(life,target.placed))return {ok:false,netShells:0,reason:'请先安置鸡群或等待料理完成'};
  const currentPaid = layoutPaidShells({placed: home.placed, voxels: home.voxels ?? [], strokes:home.strokes??[]});
  const targetPaid = layoutPaidShells(target);
  const netCost = home.creative ? 0 : targetPaid - currentPaid;

  if (netCost > 0) {
    if (life.coins < netCost) {
      return {ok: false, netShells: -netCost, reason: `恢复「${target.name}」需补足 ${netCost} 🐚（当前余额 ${life.coins} 🐚）`};
    }
    changeShells(life, -netCost, 'spend', 'build');
  } else if (netCost < 0) {
    changeShells(life, -netCost, 'refund', 'build');
  }

  const copy = structuredClone(target);
  if (home.creative) {
    for (const p of copy.placed) p.paidShells = 0;
    for (const v of copy.voxels) v.paidShells = 0;
    for(const s of copy.strokes??[])if(s.paid){s.paid=0;s.paidCells=[]}
  }
  home.placed = copy.placed;
  home.paving = copy.paving;
  home.strokes = copy.strokes;
  home.voxels = copy.voxels;
  home.souvenirSlots = copy.souvenirSlots;
  return {ok: true, netShells: -netCost, name: target.name};
}

export function buildAssetSummary(life: LifeData) {
  const home = ensureHome(life);
  const cottage = cottageData(life);
  const placedCount = home.placed.length;
  const voxelCount = home.voxels?.length ?? 0;
  const pavingCount = home.paving.length;
  const strokeCount = home.strokes?.length ?? 0;
  const expansionCount = home.expansions.length;
  const treeCount = home.trees.length;
  const furnitureCount = cottage.furniture.length;
  const preservePlantCount = cottage.plants.length;
  const investedShells =
    layoutPaidShells({placed: home.placed, voxels: home.voxels ?? [],strokes:home.strokes??[]}) +
    cottage.furniture.reduce((s, f) => s + (f.paidShells ?? 0), 0);

  return {
    placedCount,
    voxelCount,
    pavingCount,
    strokeCount,
    expansionCount,
    treeCount,
    furnitureCount,
    preservePlantCount,
    investedShells,
    snapshotCount: home.snapshots?.length ?? 0,
    hasAutoBackup: !!home.autoBackup,
  };
}
