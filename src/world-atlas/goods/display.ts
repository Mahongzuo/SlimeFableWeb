import {souvenirSpecialties} from '../../../content/atlas-goods';
import type {LifeData} from '../../life/state';

// Store each slot as a last-write-wins record. The low byte indexes the stable
// append-only keepsake catalogue (zero means empty). Existing record sync takes Max.
export const slotKeys=['local-exhibit/left','local-exhibit/centre','local-exhibit/right'] as const;
export function onDisplay(life:LifeData){
  const stamps=slotKeys.map(key=>life.records[key]??0);
  const items=stamps.map(stamp=>souvenirSpecialties[stamp%256-1]);
  return items.map((item,i)=>item&&life.dex[item.id]&&items.every((p,j)=>p?.id!==item.id||i===j||stamps[i]>stamps[j]||(stamps[i]===stamps[j]&&i<j))?item:undefined);
}
export function setDisplay(life:LifeData,slot:number,id?:string){
  const key=slotKeys[slot],index=id?souvenirSpecialties.findIndex(it=>it.id===id):-1;
  if(!key||(id&&(index<0||!life.bag[id])))return false;
  const next=Math.max(Date.now(),1+Math.floor(Math.max(...slotKeys.map(k=>life.records[k]??0))/256));
  if(id)onDisplay(life).forEach((it,j)=>{if(j!==slot&&it?.id===id)life.records[slotKeys[j]]=next*256;});
  life.records[key]=next*256+index+1;return true;
}
