import {mergeKits,ranks,type Profile,type SavedKit} from './loadout';
import type {Tier} from './repertoire';
import type {LifeData} from '../../life/state';
import {changeShells} from '../../life/shell-wallet';
import sites from './clearings.json';
import type {Vec} from '../../slime/types';

export const fighters = ['phoebe', 'guardian', 'florolo'] as const;
export type Fighter = typeof fighters[number];
export type Body = Fighter | 'slime';
export type District = keyof typeof sites;
export const names = {phoebe:'湫比', guardian:'妮儿', florolo:'糯糯', slime:'史莱姆'};
export const districts:Record<District,{name:string;anchor:Vec}> = {
  park:{name:'风车公园',anchor:[20,3,64]}, lake:{name:'镜湖岸边',anchor:[2,0,92]},
  forest:{name:'松果林',anchor:[-62,2,67]}, farm:{name:'梯田农场',anchor:[-60,2,7]},
};
export interface Visit {district:District;index:number;found:boolean}
type Entries<T> = Partial<Record<Fighter,T>>;
export interface FormJournal {
  date:string; visits:Entries<Visit>; selected:Body;
  mastery:Entries<number>;kits:Partial<Record<Profile,SavedKit>>;
  wins:Entries<number>; fastest:Entries<number>; claims:Record<string,number>;
}
export function emptyJournal():FormJournal {
  return {date:'',visits:{},selected:'slime',mastery:{},kits:{},wins:{},fastest:{},claims:{}};
}
export function formJournal(life:LifeData){return life.forms ??= emptyJournal();}
const validDay=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d);
export function readJournal(raw:Partial<FormJournal>):FormJournal {
  const out=emptyJournal();
  if(typeof raw.date==='string' && validDay(raw.date))out.date=raw.date;
  for(const id of fighters){
    const wins=raw.wins?.[id],time=raw.fastest?.[id],visit=raw.visits?.[id];
    if(wins && Number.isSafeInteger(wins) && wins>0)out.wins[id]=wins;
    if(time && Number.isFinite(time) && time>0)out.fastest[id]=time;
    const rank=raw.mastery?.[id];
    if(out.wins[id]&&rank&&Number.isInteger(rank)&&rank>0&&rank<ranks.length)out.mastery[id]=rank;
    if(raw.selected===id)out.selected=id;
    if(visit && Object.hasOwn(sites,visit.district) && Number.isInteger(visit.index) && sites[visit.district][visit.index]){
      out.visits[id]={district:visit.district,index:visit.index,found:visit.found===true};
    }
  }
  for(const [day,bits] of Object.entries(raw.claims??{})){
    if(validDay(day)&&Number.isInteger(bits)&&bits>0&&bits<=7)out.claims[day]=bits;
  }
  mergeKits(out,raw.kits);
  return out;
}
// A legacy victory without a recorded tier counts as normal. Derive bonuses
// from the highest clear so retries, imports and tab merges cannot stack them.
export const tierBonus=(tier:Tier)=>5*(1+ranks.indexOf(tier));
export const formBonus=(book:FormJournal,id:Fighter)=>book.wins[id]?tierBonus(ranks[book.mastery[id]??0]):0;
export const reward=15;
export function claimed(book:FormJournal,date:string,id:Fighter){
  return !!((book.claims[date]??0) & (1<<fighters.indexOf(id)));
}
export function finishVictory(life:LifeData,date:string,id:Fighter,seconds:number,tier:Tier='normal'){
  const book=formJournal(life),firstWin=!book.wins[id],shells=claimed(book,date,id)?0:reward;
  const rank=ranks.indexOf(tier);
  if(rank>(book.mastery[id]??0))book.mastery[id]=rank;
  if(shells){
    book.claims[date]=(book.claims[date]??0)|(1<<fighters.indexOf(id));
    changeShells(life,shells,'earn','daily');
  }
  book.wins[id]=(book.wins[id]??0)+1;
  book.fastest[id]=Math.min(seconds,book.fastest[id]??Infinity);
  return {firstWin,shells};
}
/** Claims are unioned by day and fighter so two tabs cannot pay the same victory twice. */
export function mergeForms(life:LifeData,incoming:FormJournal){
  const book=formJournal(life);
  for(const [date,bits] of Object.entries(incoming.claims)){
    for(const id of fighters)if((bits & (1<<fighters.indexOf(id))) && !claimed(book,date,id))
      changeShells(life,reward,'earn','daily');
    book.claims[date]=(book.claims[date]??0)|bits;
  }
  for(const id of fighters){
    if((incoming.mastery?.[id]??0)>(book.mastery[id]??0))book.mastery[id]=incoming.mastery[id];
    if(incoming.wins[id])book.wins[id]=Math.max(book.wins[id]??0,incoming.wins[id]!);
    if(incoming.fastest[id])book.fastest[id]=Math.min(book.fastest[id]??Infinity,incoming.fastest[id]!);
    if(book.date===incoming.date && incoming.visits[id]?.found && book.visits[id])book.visits[id]!.found=true;
  }
  mergeKits(book,incoming.kits);
  if(incoming.date>book.date){book.date=incoming.date;book.visits=structuredClone(incoming.visits);}
}
function shuffle<T>(values:T[],seed:string){
  let n=2166136261;
  for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619);
  for(let i=values.length-1;i>0;i--){
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    const j=Math.floor(n/4294967296*(i+1));[values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
export function visitPoint(v:Visit){return sites[v.district][v.index];}
/** Candidate clearings were sampled on the main island's connected pedestrian route graph. */
export function schedule(book:FormJournal,date:string,seed:string,clear:(x:number,z:number)=>boolean){
  let changed=false;
  if(book.date!==date){book.date=date;book.visits={};changed=true;}
  const reserved=new Set<District>();
  const prior={...book.visits}, positions:number[][]=[];
  const apart=(x:number,z:number)=>positions.every(([px,pz])=>Math.hypot(px-x,pz-z)>22);
  for(const id of fighters){
    const prev=book.visits[id];
    if(prev && !reserved.has(prev.district) && apart(...visitPoint(prev) as [number,number]) && clear(...visitPoint(prev) as [number,number])){
      reserved.add(prev.district);positions.push(visitPoint(prev));
    }
    else if(prev){delete book.visits[id];changed=true;}
  }
  for(const id of fighters){
    if(book.visits[id])continue;
    const key=seed+date+id,order=shuffle(Object.keys(sites) as District[],key);
    if(prior[id])order.unshift(prior[id]!.district);
    for(const district of order){
      if(reserved.has(district))continue;
      const index=shuffle(sites[district].map((_,i)=>i),key+district).find(i=>{
        const [x,z]=sites[district][i];return apart(x,z)&&clear(x,z);
      });
      if(index===undefined)continue;
      book.visits[id]={district,index,found:prior[id]?.found??false};
      reserved.add(district);positions.push(sites[district][index]);changed=true;break;
    }
  }
  return changed;
}
export function clue(book:FormJournal,id:Fighter){
  const visit=book.visits[id];
  if(!visit)return '正在寻找可交手的空地';
  const signs={phoebe:'有人看见剑光折返',guardian:'传来两声钟鸣',florolo:'风里飘着花瓣和乐音'};
  return districts[visit.district].name+'附近，'+signs[id]+'。';
}
