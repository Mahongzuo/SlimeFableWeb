import type {SaveData} from '../game/save-codec';

declare const __SF_STEAM__: boolean;
export const steamBuild = typeof __SF_STEAM__ !== 'undefined' && __SF_STEAM__;
import {island,type Island} from '../game/island-slot';
type Account=SaveData & {studio?:SaveData; priorStudio?:SaveData; priorGarden?:SaveData};
type Loader = {progress:Account|null;backup:Account|null;device:Account|null};
type Request = (path:string, data?:string)=>any;
let cache:ReturnType<typeof openProfile>|undefined;
export const profile = () => {
  if(!cache) throw Error('Steam profile unavailable');
  return cache;
};

// Save.write() is synchronous throughout the game. The webview sends a local
// request to the Rust protocol, never to the network, before changing pages.
function native(path:string, data='') {
  const xhr=new XMLHttpRequest();
  xhr.open('POST','http://slimevault.localhost/'+path,false);
  xhr.send(data);
  if(xhr.status!==200) throw Error('Unavailable');
  const result=JSON.parse(xhr.responseText);
  if(result?.error) throw Object.assign(Error(result.error),{recoverable:result.recoverable});
  return result;
}
export function openProfile(request:Request, earned:(save:SaveData)=>string[], slot:Island=island) {
  const state:Loader=request('load');
  let account=state.progress, previous=state.backup;
  let reported='',restoring=false;
  function world(a:Account|null,which:Island){
    if(!a)return null;
    if(which==='studio')return a.studio??null;
    const {studio,priorStudio,priorGarden,...main}=a;
    return main;
  }
  function unlock(s:SaveData) {
    try {
      const ids=JSON.stringify(s.steamAwards??[]);
      if(ids!=='[]'&&ids!==reported&&request('unlock',ids))reported=ids;
    } catch { /* Steam can be offline. Reconcile on the next successful save. */ }
  }
  if(account)unlock(account);
  function commit(value:SaveData,which:Island,practice:boolean) {
    if(restoring)throw Error('Profile is reloading');
    const old=world(account,which);
    const next:Account=which==='studio'?{...account!,studio:value}:value;
    if(which==='studio'){
      if(!account)throw Error('Save the home island first');
      if(old)next.priorStudio=old;
    }else if(account?.studio){
      next.studio=account.studio;
      next.priorStudio=account.priorStudio;
      if(old)next.priorGarden=old;
    }
    if(account?.meta&&next.meta)next.meta={...next.meta,revision:Math.max(account.meta.revision+1,next.meta.revision)};
    const awards=new Set(account?.steamAwards??[]);
    if(!practice&&which==='garden') for(const id of earned(value))awards.add(id);
    next.steamAwards=[...awards].sort();
    const {quality,...progress}=next;
    if(request('save',JSON.stringify(progress))!==true)throw Error('Steam save failed');
    previous=account;account=next;
    try{localStorage.setItem('slimefable.steam.quality',value.quality)}catch{}
    unlock(next);
  }
  return {
    read(backup=false,which=slot) {
      const saved=backup?((which==='garden'?account?.priorGarden:account?.priorStudio)??world(previous,which)):world(account,which);
      return saved?JSON.stringify(saved):null;
    },
    device:world(state.device,slot),
    restoreDevice() {
      const device=world(state.device,slot),active=world(account,slot);
      if(!device||!active)return false;
      const local=structuredClone(device);
      local.meta={schema:2,createdAt:local.meta?.createdAt??Date.now(),updatedAt:Date.now(),
        revision:Math.max(local.meta?.revision??0,active.meta?.revision??0)+1};
      local.quality=active.quality;
      commit(local,slot,false);
      restoring=true;
      return true;
    },
    commit(encoded:string,practice=false) {commit(JSON.parse(encoded),slot,practice)},
    replaceStudio(value:SaveData) {commit(value,'studio',true)}
  };
}
export function initProfile(earned:(s:SaveData)=>string[]) {
  try {
    cache=openProfile(native,earned);
  } catch(err:any) {
    const offline=err.message==='offline';
    const box=document.createElement('section');
    box.style.cssText='position:fixed;inset:0;display:grid;place-content:center;text-align:center;gap:18px;padding:36px;background:#143837;color:#fffbdf;z-index:2147483647;font:18px/1.7 system-ui';
    box.innerText=err.message==='unsupported'?'此存档版本或账号不匹配。原文件已保留。\nIncompatible save or different account. The file has been kept.':
      offline?'本机还没有此账号的存档。请联网完成首次同步。\nConnect to Steam to sync this account before playing offline.':
      err.recoverable?'无法读取当前存档。是否恢复本机的有效副本？\nCannot read this save. Restore a local copy?':
      '无法打开 Steam 存档。请确认已从 Steam 启动且只运行一个游戏实例。\nCannot open this profile. Launch one copy of the game from Steam.';
    function button(label:string,click:()=>void) {
      const b=document.createElement('button'); b.textContent=label;
      b.style.cssText='padding:12px;background:#ffe6a2;color:#143837;border-radius:14px;cursor:pointer';
      b.onclick=click;box.appendChild(b);
    }
    if(err.recoverable)button('恢复本机备份 / Restore local backup',()=>{ native('recover');location.reload(); });
    button('重新读取 / Retry',()=>location.reload());
    document.body.replaceChildren(box);
    throw err;
  }
}
