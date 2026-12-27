import type {SaveData} from '../game/save-codec';
import {L, tx} from '../i18n/locale';
import {choose, mark, type Project} from '../journey/state';
import {ITEMS} from '../life/catalog';
import {beijingDay} from '../life/clock';
import {setSelectedBait} from '../life/fishing';
import {changeShells} from '../life/shell-wallet';
import {addItem, takeItem, type LifeData} from '../life/state';
import {addHomeXp} from '../life/unlocks';
import {rememberGathering} from './memories';
import {noteActivity, seasons} from './calendar';

export const visitors = [
  {id:'kite', favorite:'crop-radish', name:L('阿筝','Zheng'), preferred:L('脆萝卜正好带去放风筝！','Crisp radishes are perfect on a kite outing!')},
  {id:'drum', favorite:'crop-corn', name:L('冬冬','Dong'), preferred:L('玉米粒掉进碗里，听着像雨点鼓！','The corn sounds like a rain drum in the bowl!')},
  {id:'tea', favorite:'crop-tea', name:L('云娘','Yun'), preferred:L('下次用你的嫩茶来做茶点吧。','Let’s make tea cakes with your leaves next time.')},
];
// The stored key includes the stable item ID. No translated names enter the save.
export function tasteMemory(life:LifeData, id:string) {
  const friend=visitors.find(a=>a.id===id);
  if(!friend)return '';
  const prefix='harvest/taste/'+id+'/';
  const recent=Object.keys(life.records).filter(k=>k.startsWith(prefix)).sort((a,b)=>life.records[b]-life.records[a])[0];
  if(!recent)return '';
  const item=recent.slice(prefix.length);
  if(!ITEMS[item])return '';
  return item===friend.favorite ? tx(friend.preferred) :
    tx(L('还记得你带来的{food}，下回想试试{favorite}。','I remember your {food}. Could we try {favorite} next time?'),
      {food:tx(ITEMS[item].name),favorite:tx(ITEMS[friend.favorite].name)});
}
export function sharedTaste(save:SaveData, id:string, item:string, now=Date.now()) {
  const {life,journey:j}=save;
  const friend=visitors.find(a=>a.id===id);
  const day=beijingDay(now),key='harvest/invite/'+id+'/'+day;
  if(!j?.levels.market||!friend||life.records[key]||!['crop','food'].includes(ITEMS[item]?.kind)||!takeItem(life,item))return false;
  life.records[key]=1;
  life.records['harvest/taste/'+id+'/'+item]=now;
  life.records['harvest/guest/'+id]=(life.records['harvest/guest/'+id]??0)+1;
  addHomeXp(life,item===friend.favorite?15:8);
  noteActivity(life,'invite',day);
  rememberGathering(life,'market');
  choose(j,'show/market',item);
  mark(j,'event/market');
  return true;
}
export function craftBait(life: LifeData, ingredient:string){
  if(ITEMS[ingredient]?.kind!=='crop'||!takeItem(life,ingredient))return false;
  addItem(life,'bait-seasons',3);
  setSelectedBait(life,'bait-seasons');
  return true;
}
export const upgrades = [
  {id:'finish',cost:60,site:'market',name:L('琥珀花冠','Amber wreath')},
  {id:'trim',cost:90,site:'market',name:L('集市 · 蜜橘条篷','Market · Mandarin awning')},
  {id:'fair',cost:120,site:'fair',name:L('庆典 · 紫藤花灯','Festival · Wisteria lights')},
] as const;
export function sponsor(save:SaveData, id:string, material:string){
  const job=upgrades.find(p=>p.id===id);
  const {life,journey:j}=save, key='harvest/'+id;
  if(!job||!j?.levels[job.site]||life.records[key]||ITEMS[material]?.kind!=='artisan'||!(life.bag[material]>=1))return false;
  if(!changeShells(life,-job.cost,'spend','shop'))return false;
  takeItem(life,material);
  life.records[key]=1;
  if(id!=='finish')choose(j,'show/sponsor/'+id,'on');
  return true;
}
export function toggleSponsor(save:SaveData, id:string){
  const j=save.journey,key='show/sponsor/'+id;
  if(!j||!['fair','trim'].includes(id)||!save.life.records['harvest/'+id])return false;
  choose(j,key,j.choices[key]?.value==='on'?'off':'on');
  return true;
}
export const displays = [
  {id:'base',name:L('原色','Original'),xp:0},
  {id:'jade',name:L('竹影青','Jade garden'),xp:1300},
  {id:'dusk',name:L('暮霞红','Sunset quay'),xp:1550},
  ...seasons.map((name,i)=>({id:'season'+i,name,xp:0})),
];
export function canDisplay(life:LifeData,id:string) {
  const style=displays.find(a=>a.id===id);
  return !!style&&(id.startsWith('season') ? !!life.records['harvest/season/'+id.slice(6)] : (life.home?.xp??0)>=style.xp);
}
export function applyDisplay(save:SaveData,id:string) {
  if(!save.journey||!canDisplay(save.life,id))return false;
  choose(save.journey,'show/harbor-palette',id);
  return true;
}
export function notePerformance(life:LifeData,p:Project,day:string){
  noteActivity(life,p,day);
  rememberGathering(life,p);
  if(p==='market'||p==='music'||p==='fair'){
    for(const v of visitors)if(life.records['harvest/guest/'+v.id])life.records['harvest/attended/'+v.id+'/'+p]=1;
  }
}
