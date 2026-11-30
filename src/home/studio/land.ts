import {isBuildItemUnlocked} from '../../life/unlocks';
import type {ExpandedTile,LifeData} from '../../life/state';
import {computeDynamicFrontier, expansionCost, resolveExpansionSlot, tileKey} from '../../world/expansion';
import {studioLayoutCost,studioLayoutItems} from './layouts';

export function lockedLayoutItems(life:LifeData,layout:string){
  if(!layout || life.home?.creative)return [];
  return studioLayoutItems(layout).filter(d=>!isBuildItemUnlocked(life,d.id,life.home));
}

export function landQuote(owned: ExpandedTile[], pending: readonly string[], layout: string, freeLand: boolean, creative: boolean) {
  if (creative || !pending.length) return 0;
  const parcels = pending.reduce((sum, _, i) => sum + expansionCost(owned.length + i, freeLand), 0);
  return parcels + (layout ? studioLayoutCost(layout) : 0);
}

/** Preserve the connected component touching owned land when an intermediate cell is removed. */
export function connectedSelection(owned: ExpandedTile[], ids: readonly string[]) {
  const waiting = new Set(ids);
  const accepted: string[] = [];
  while (waiting.size) {
    const frontier = computeDynamicFrontier(owned, [0, 0], Infinity, accepted);
    let progressed = false;
    for (const slot of frontier) {
      const id = tileKey(slot.gx, slot.gz);
      if (waiting.delete(id)) { accepted.push(id); progressed = true; }
    }
    if (!progressed) break;
  }
  return ids.filter(id => accepted.includes(id));
}

export function toggleParcel(owned: ExpandedTile[], selected: readonly string[], id: string) {
  const slot = resolveExpansionSlot(id);
  if (!slot) return [...selected];
  const key = tileKey(slot.gx, slot.gz);
  return connectedSelection(owned, selected.includes(key) ? selected.filter(s => s !== key) : [...selected, key]);
}
