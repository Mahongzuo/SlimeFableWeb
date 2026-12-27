import {specialtyById} from '../../../content/atlas-goods';
import {addItem,record,ensureHome,type LifeData} from '../../life/state';
import {changeShells} from '../../life/shell-wallet';
import {recordRoutineAction} from '../../life/daily-routine';
import {rewardDay} from '../../life/clock';

export const firstReward=12, repeatReward=3;
export const harvestDay=(now=Date.now())=>Date.parse(rewardDay(now))/86400000;
export function available(life:LifeData,id:string,day=harvestDay()){
  return (life.records['gather/'+id]??-1)<day;
}
export function gather(life:LifeData,id:string,now=Date.now()){
  const day=harvestDay(now);
  if(!specialtyById.has(id)||!available(life,id,day))return 0;
  const first=record(life,id),reward=first?firstReward:repeatReward;
  const slot='pantry/'+id+'/'+Math.floor(day/30);
  life.records[slot]=(life.records[slot]??0)|(1<<(day%30));
  addItem(life,id);
  life.records['gather/'+id]=day;
  changeShells(life,reward,'earn','specialty',now);
  recordRoutineAction(life,'atlas_explore',1);
  return reward;
}

// A 30-day block fits in a positive integer. Independent saves can union actual
// local harvests and consumed portions without duplicating an item or its shells.
export function markTasted(life:LifeData,id:string){
  const prefix='pantry/'+id+'/';
  for(const key of Object.keys(life.records).filter(k=>k.startsWith(prefix)).sort()){
    const used='tasted/'+key.slice(7),left=life.records[key]&~(life.records[used]??0);
    if(left){life.records[used]=(life.records[used]??0)|(left & -left);return;}
  }
}
function count(bits:number){let n=0;while(bits){bits&=bits-1;n++;}return n;}
export function mergePantry(merged:LifeData,local:LifeData,incoming:LifeData){
  const totals=new Map<string,{found:number;stock:number;before:number}>();
  const keys=new Set([...Object.keys(local.records),...Object.keys(incoming.records)]);
  for(const key of keys){
    if(!key.startsWith('pantry/'))continue;
    const [,id]=key.split('/');if(!specialtyById.has(id))continue;
    const used='tasted/'+key.slice(7),old=local.records[key]??0,all=old|(incoming.records[key]??0);
    merged.records[key]=all;
    const eaten=((local.records[used]??0)|(incoming.records[used]??0))&all;
    if(eaten)merged.records[used]=eaten;
    const t=totals.get(id)??{found:0,stock:0,before:0};
    t.found+=count(all);t.stock+=count(all&~eaten);t.before+=count(old);totals.set(id,t);
  }
  for(const [id,t] of totals){
    if(t.stock)merged.bag[id]=t.stock;else delete merged.bag[id];
    if(merged.dex[id])merged.dex[id].n=t.found;
    const delta=(t.found-t.before)*repeatReward+(t.found&&!t.before?firstReward-repeatReward:0);
    if(delta>0)changeShells(merged,delta,'earn','specialty');
  }
  for(const b of incoming.home?.activeBuffs??[]){
    if(!specialtyById.has(b.foodId)||b.until<=Date.now())continue;
    const home=ensureHome(merged),buffs=home.activeBuffs??=[];
    if(!buffs.some(old=>old.effect===b.effect && old.until>=b.until)){
      home.activeBuffs=buffs.filter(old=>old.effect!==b.effect).concat({...b});
    }
  }
}
