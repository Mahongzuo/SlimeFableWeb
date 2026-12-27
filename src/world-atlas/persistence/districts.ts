import { freshHome, type LifeData, type HomeBuildState } from '../../life/state';
import { migrateAndSanitizeSave, parseImportEnvelope } from '../../game/save-codec';
import type { Save } from '../../game/save';
import { atlasSave } from './state';
import {steamBuild} from '../../steam/bridge';
import {creative,preview,studioCopy} from '../../game/island-slot';
export type District = { home: HomeBuildState; plots: LifeData['plots']; harvest: Record<string, number> };
export const fresh = (): District => ({ home: freshHome(), plots: {}, harvest: {} });
let database: Promise<IDBDatabase> | undefined;
function db() {
  return (database ??= new Promise((resolve, reject) => {
    const q = indexedDB.open('slimefable.atlas', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('districts');
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  }));
}
async function store(key: string, value?: District) {
  const database = await db();
  return new Promise<District | undefined>((resolve, reject) => {
    const tx = database.transaction('districts', value ? 'readwrite' : 'readonly'),
      s = tx.objectStore('districts');
    const q = value ? s.put(value, key) : s.get(key);
    tx.oncomplete = () => resolve(value ?? (q.result as District));
    tx.onabort = () => reject(tx.error);
  });
}
let writes = Promise.resolve();
export async function readDistrict(save: Pick<Save,'data'>, id: string) {
  await writes;
  const key = save.data.worldAtlas?.districts[id];
  const data = !key ? fresh() : steamBuild ? structuredClone(save.data.steamDistricts?.[id]) : await store(key);
  if (!data) throw Error('Missing district ' + id);
  if(data.home?.placed?.some(p=>p.house)){
    data.home=migrateAndSanitizeSave({v:2,life:{...save.data.life,home:data.home,plots:data.plots}}).data.life.home!;
  }
  if(!preview){data.home.creative=creative;data.home.sandboxFreeExpand=false;}
  return data;
}
// Fork district references before publishing the copied island. Never reuse the
// source's mutable IndexedDB keys, including keys from imported saves.
export async function forkIsland(save:Save) {
  await writes;
  const copy=studioCopy(save.data,crypto.randomUUID());
  for(const id of Object.keys(copy.worldAtlas?.districts??{})){
    const d=await readDistrict(save,id);
    d.home.creative=true;
    const key=crypto.randomUUID();
    if(steamBuild)(copy.steamDistricts??={})[id]=d;
    else await store(key,d);
    copy.worldAtlas!.districts[id]=key;
  }
  return copy;
}
// Publish a reference only after IndexedDB commits. Imported saves use a new
// namespace so restoring a previous local backup can still resolve its records.
export function writeDistrict(save: Save, id: string, data: District) {
  const snapshot = structuredClone(data);
  if(steamBuild) {
    // Persist data and index as one revision, even when leaving the district.
    const a=save.data.worldAtlas??=atlasSave();
    const areas=save.data.steamDistricts??={};
    const old=areas[id], key=a.districts[id];
    areas[id]=snapshot;
    a.districts[id]=key??crypto.randomUUID();
    if(save.write().ok) return Promise.resolve();
    if(old)areas[id]=old;else delete areas[id];
    if(!key)delete a.districts[id];
    return Promise.reject(Error('District save failed'));
  }
  const job = writes.then(async () => {
    const a = (save.data.worldAtlas ??= atlasSave()), previous=a.districts[id];
    // Preserve the disk records referenced by the pre-upgrade/replace archive.
    const archived=save.archivedIsland()?.worldAtlas?.districts[id];
    const key = previous && previous!==archived ? previous : crypto.randomUUID();
    await store(key, snapshot);
    a.districts[id] = key;
    if (!save.write().ok) {
      if(previous)a.districts[id]=previous;else delete a.districts[id];
      throw Error('Save storage unavailable');
    }
  });
  writes = job.catch(() => {});
  return job;
}
export async function archivedPortable(save: Save) {
  const data=save.archivedIsland();
  if(!data)throw Error('Missing archive');
  const districts:Record<string,District>={};
  for(const id of Object.keys(data.worldAtlas?.districts??{}))districts[id]=await readDistrict({data},id);
  return {format:'slimefable-save',schemaVersion:2,exportedAt:Date.now(),save:data,districts,audio:{}};
}

export async function portable(save: Save) {
  await writes;
  const env = save.exportEnvelope(),
    districts: Record<string, District> = {};
  for (const id of Object.keys(env.save.worldAtlas?.districts ?? {})) districts[id] = await readDistrict(save, id);
  return { ...env, districts };
}
export async function importPortable(save: Save, text: string) {
  if(steamBuild) return save.importEnvelope(text);
  const parsed = parseImportEnvelope(text);
  if (!parsed.ok) return parsed;
  const env = JSON.parse(text),
    s = env.save ?? env;
  if (!s.worldAtlas) return save.importEnvelope(text);
  const a = atlasSave(s.worldAtlas);
  for (const id of Object.keys(a.districts)) {
    const d = env.districts?.[id];
    if (!d?.home || !d.plots) throw Error('Missing district ' + id);
    const life = migrateAndSanitizeSave({ v: 2, life: { ...s.life, home: d.home, plots: d.plots } }).data.life;
    const key = crypto.randomUUID();
    await store(key, { home: life.home!, plots: life.plots, harvest: d.harvest ?? {} });
    a.districts[id] = key;
  }
  s.worldAtlas = a;
  return save.importEnvelope(JSON.stringify(env));
}
