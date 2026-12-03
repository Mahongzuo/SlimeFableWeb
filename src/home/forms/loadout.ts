import {deckFor,type Tier} from './repertoire';
import {moveFor,type FormId} from './moves';
import type {FormJournal} from './journal';

export const ranks:Tier[]=['normal','medium','hard','nightmare'];
export const slots=['E','R','Q'] as const;
export type Slot=typeof slots[number];
export type Profile=FormId | `slime-${number}`;
export type Kit=Partial<Record<Slot,string>>;
export interface SavedKit {revision:number;kit:Kit}
export const profiles:Profile[]=['slime-0','slime-1','slime-2','slime-3','slime-4','slime-5','phoebe','guardian','florolo'];
export const profileFor=(form:FormId|'slime',el:number):Profile=>form==='slime'?`slime-${el}`:form;
export const nativeNames={
  phoebe:{E:'裂光突进',R:'折光回锋',Q:'钟裂终式'},
  guardian:{E:'落钟印',R:'双环回震',Q:'三叠钟鸣'},
  florolo:{E:'花谱',R:'花间返奏',Q:'彼岸终曲'},
};
export const nativeCommand={E:'skill',R:'technique',Q:'ultimate'} as const;
export interface Art {
  id:string;owner:FormId;name:string;rank:number;ultimate:boolean;cd:number;range:number;
  native?:Slot;move?:ReturnType<typeof deckFor>[number];
}
// Stable motif keys keep awards independent of the AI rotation order.
const hard=new Set(['cross','saber','prism','feather','string','bud','flake','wall','shard']);
const finals=new Set(['sun','lotus','crown']);
export const arts:Art[]=(Object.keys(nativeNames) as FormId[]).flatMap(owner=>{
  const original=slots.map(native=>{
    const m=moveFor(owner,nativeCommand[native]);
    return {id:owner+'.'+native,owner,name:nativeNames[owner][native],rank:0,ultimate:native==='Q',native,cd:m.cd??0,range:m.reach};
  });
  const learned=(['medium','nightmare'] as const).flatMap(t=>deckFor(owner,t).map(move=>{
    const rank=t==='medium'?1:hard.has(move.motif)?2:3,ultimate=finals.has(move.motif);
    return {id:owner+'.'+move.motif,owner,name:move.name,rank,ultimate,move,range:move.range,cd:ultimate?16:3+rank};
  }));
  return [...original,...learned.sort((a,b)=>a.rank-b.rank)];
});
const byId=new Map(arts.map(a=>[a.id,a]));
export const known=(book:FormJournal,a:Art)=>!!book.wins[a.owner]&&(book.mastery[a.owner]??0)>=a.rank;
export const rewards=(book:FormJournal,id:FormId,tier:Tier)=>arts.filter(a=>a.owner===id&&a.rank>0&&a.rank<=ranks.indexOf(tier)&&!known(book,a));
export function equipped(profile:Profile,kit:Kit,slot:Slot){
  return byId.get(kit[slot]??profile+'.'+slot);
}
export function eligible(profile:Profile,slot:Slot,a:Art){
  return slot==='Q'?a.ultimate&&a.owner===profile:!a.ultimate;
}
export function validKit(book:FormJournal,p:Profile,k:Kit){
  const seen=new Set<string>();let borrowed=0;
  if(!profiles.includes(p)||(!p.startsWith('slime-')&&!book.wins[p as FormId]))return false;
  for(const slot of slots){
    const a=equipped(p,k,slot);
    if(!a){if(k[slot]!==undefined)return false;continue;}
    if(!known(book,a)||!eligible(p,slot,a)||seen.has(a.id))return false;
    seen.add(a.id);
    if(a.owner!==p&&++borrowed>1)return false;
  }
  return true;
}
export function saveKit(book:FormJournal,p:Profile,k:Kit){
  if(!validKit(book,p,k))return false;
  book.kits[p]={revision:(book.kits[p]?.revision??0)+1,kit:{...k}};
  return true;
}
export function mergeKits(book:FormJournal,raw:FormJournal['kits']|undefined){
  for(const p of profiles){
    const entry=raw?.[p];
    if(!entry||!Number.isSafeInteger(entry.revision)||entry.revision<1||!entry.kit)continue;
    const kit:Kit={};
    for(const slot of slots)if(typeof entry.kit[slot]==='string')kit[slot]=entry.kit[slot];
    const old=book.kits[p];
    if(validKit(book,p,kit)&&(!old||entry.revision>old.revision||
      entry.revision===old.revision&&JSON.stringify(kit)>JSON.stringify(old.kit)))book.kits[p]={revision:entry.revision,kit};
  }
}
