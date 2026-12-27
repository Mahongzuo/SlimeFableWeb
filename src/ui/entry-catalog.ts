import type {DailyMode} from '../../content/daily-modes';

/** Only fields read by the harbour before a player opens a book or gate. */
export function harborIndex(records: readonly DailyMode[]) {
  return records.map(({id,day,kind,title,year,saveId,playPath,chapterId,additional}) =>
    ({id,day,kind,title,year,saveId,playPath,chapterId,additional}));
}

/** Portals retain references to the list entries. Fill these objects in place. */
export function hydrateIndex(index: Pick<DailyMode,'id'|'saveId'>[], records: readonly DailyMode[]) {
  if (index.length !== records.length || index.some((m,i)=>m.id!==records[i].id || m.saveId!==records[i].saveId))
    throw new Error('Mismatched history index');
  index.forEach((mode,i)=>Object.assign(mode, records[i]));
}
