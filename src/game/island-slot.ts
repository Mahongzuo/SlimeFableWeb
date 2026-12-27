import type {SaveData} from './save-codec';

export type Island = 'garden'|'studio';
const tabKey='slimefable.island.tab';
export const preview=typeof location!=='undefined'&&['island','sun','gallery'].includes(new URLSearchParams(location.search).get('meadow')??'');
function activeIsland():Island {
  try {return !preview&&sessionStorage.getItem(tabKey)==='studio'?'studio':'garden'}
  catch {return 'garden'}
}
// Fixed for the page lifetime. Changing another tab must never retarget a late save.
export const island=activeIsland();
export const creative=island==='studio';
export const webKey=(slot:Island,backup=false)=>
  (backup?'slimefable.web.save.backup':'slimefable.web.save.v1')+(slot==='studio'?'.studio':'');
export function travelTo(slot:Island){
  if(preview)throw Error('preview');
  sessionStorage.setItem(tabKey,slot);
  if(activeIsland()!==slot)throw Error('session');
  location.replace(location.pathname);
}
export function applyIsland(s:SaveData,slot:Island) {
  if(preview)return;
  s.island=slot;
  const h=s.life.home;
  if(h){h.creative=slot==='studio'; h.sandboxFreeExpand=false;}
}
export function studioCopy(s:SaveData,id:string){
  const copy=structuredClone(s);
  applyIsland(copy,'studio');
  copy.islandInstance=id;
  delete copy.steamAwards;
  copy.meta={schema:2,createdAt:Date.now(),updatedAt:Date.now(),revision:1};
  return copy;
}
export function canReadIsland(data:SaveData,slot:Island){
  return (data.island??'garden')===slot;
}
export function sameIsland(a:SaveData,b:SaveData) {
  return (a.island??'garden')===(b.island??'garden') && a.islandInstance===b.islandInstance;
}
