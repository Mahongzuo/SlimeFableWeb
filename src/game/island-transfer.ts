import {steamBuild,profile} from '../steam/bridge';
import type {Save} from './save';
import {type SaveData} from './save-codec';
import {forkIsland} from '../world-atlas/persistence/districts';
import {preview,creative,canReadIsland,webKey,type Island} from './island-slot';

export function islandRaw(slot:Island){
  return steamBuild?profile().read(false,slot):localStorage.getItem(webKey(slot));
}
export function otherIsland():SaveData|null {
  const slot=creative?'garden':'studio';
  const raw=islandRaw(slot);
  if(!raw)return null;
  const data=JSON.parse(raw);
  if(!data?.life||![1,2].includes(data.v)||!canReadIsland(data,slot))throw Error('Wrong island');
  return data;
}
// Hold the old copy independently of the rotating autosave.
export function publishStudio(store:Storage,data:SaveData,expected:string|null){
  const key=webKey('studio'),text=JSON.stringify(data);
  if(data.island!=='studio'||!data.islandInstance||store.getItem(key)!==expected)throw Error('Changed');
  if(expected)store.setItem(key+'.before-copy',expected);
  store.setItem(key,text);
  if(store.getItem(key)!==text)throw Error('Readback');
}
export async function copyToStudio(save:Save,expected:string|null){
  if(creative||preview||!save.write().ok)throw Error('Current island');
  const data=await forkIsland(save);
  if(steamBuild){
    if(profile().read(false,'studio')!==expected)throw Error('Changed');
    profile().replaceStudio(data);
  }else publishStudio(localStorage,data,expected);
  if(otherIsland()?.islandInstance!==data.islandInstance)throw Error('Readback');
}
