import type {LifeData} from './state';
import {changeShells} from './shell-wallet';
import {people,personById,type Person,type PersonIsland} from '../../content/people';
import {elements} from '../slime/elements';
import {atlasById} from '../../content/people/atlas';
import {workerById} from '../../content/workshops';
import bakedSlots from '../home/people/map-slots.json';

/** A full roster should be able to appear once within this many dates. */
export const VISITOR_DAYS=20;
/** Keep the islands populated while a roster is still smaller than the twenty-day pace. */
export const VISITOR_FLOOR=4;
export function visitorQuota(poolSize:number,places:number){
  if(poolSize<=0||places<=0)return 0;
  return Math.min(poolSize,places,Math.max(VISITOR_FLOOR,Math.ceil(poolSize/VISITOR_DAYS)));
}
function spacedSlots(placeCount:number,count:number,seed:string){
  return shuffle([...Array(placeCount).keys()],seed+'-places').slice(0,count);
}

export const islandNames={cangque:'沧阙岛',atlantis:'亚特兰蒂斯','four-harbors':'四津岛'};
export function searchPeople(book:PeopleJournal,search:string,page:number,roster:readonly Person[]=people){
  const query=search.trim().toLowerCase();
  const matches=roster.filter(p=>{
    const entry=book.known[p.id];
    return entry && (!query || [p.name,...p.aliases,p.era,p.field,islandNames[p.island],elements[entry.element]?.name].join(' ').toLowerCase().includes(query));
  });
  const pages=Math.max(1,Math.ceil(matches.length/12)),current=Math.max(0,Math.min(page,pages-1));
  return {rows:matches.slice(current*12,current*12+12),current,pages};
}

export interface Visit {id:string;island:PersonIsland;slot:number}
export interface PeopleJournal {
  known:Record<string,{element:number;date:string}>;
  following?:string;
  date:string;
  visits:Visit[];
  lastSeen:Record<string,string>;
  matchSeq:number;
  pending?:{id:string;seq:number};
}
export function journal(life:LifeData):PeopleJournal {
  return life.people??={known:{},date:'',visits:[],lastSeen:{},matchSeq:0};
}
function shuffle<T>(items:T[],seed:string){
  let n=2166136261;
  for(const c of seed)n=Math.imul(n^c.charCodeAt(0),16777619);
  for(let i=items.length-1;i>0;i--){
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    const j=Math.floor(n/4294967296*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}
export function visitSchedule(life:LifeData,date:string,roster:readonly {id:string;island:PersonIsland}[]=people){
  const book=journal(life);
  if(book.date===date)return book.visits;
  const visits:Visit[]=[];
  for(const island of ['cangque','atlantis','four-harbors'] as const){
    const places=bakedSlots[island].length;
    const pool=roster.filter(p=>p.island===island);
    const unmet=pool.filter(p=>!book.known[p.id]);
    const count=Math.min(unmet.length,visitorQuota(pool.length,places));
    const slots=spacedSlots(places,count,date+island);
    shuffle(unmet,date+island).slice(0,count).forEach((p,i)=>{visits.push({id:p.id,island,slot:slots[i]});book.lastSeen[p.id]=date;});
  }
  book.visits=visits;book.date=date;return visits;
}
export function meetPerson(life:LifeData,id:string,date:string,random=Math.random){
  const book=journal(life);
  if((!personById.has(id)&&!atlasById.has(id)&&!workerById.has(id))||book.known[id])return false;
  book.known[id]={date,element:Math.min(5,Math.floor(random()*6))};
  changeShells(life,3,'earn','people');return true;
}
/** Region encounters use the life record union when importing an older or parallel save. */
export function meetAtlasPerson(life:LifeData,id:string,date:string){
  if(!atlasById.has(id))return false;
  const first=meetPerson(life,id,date);
  life.records['atlas-guest-'+id]??=1;
  return first;
}
export function followPerson(life:LifeData,id?:string){
  const book=journal(life);
  if(id && (!personById.has(id)||!book.known[id]))return false;
  book.following=id;return true;
}
export function beginPractice(life:LifeData,id:string){
  const book=journal(life);
  if(!book.known[id])return 0;
  const seq=++book.matchSeq;book.pending={id,seq};return seq;
}
export function finishPractice(life:LifeData,id:string,seq:number,won:boolean){
  const book=journal(life);
  if(book.pending?.id!==id || book.pending.seq!==seq)return 0;
  delete book.pending;
  if(!won)return 0;
  changeShells(life,8,'earn','people');return 8;
}
