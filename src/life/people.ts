import type {LifeData} from './state';
import {changeShells} from './shell-wallet';
import {people,personById,type Person,type PersonIsland} from '../../content/people';
import {elements} from '../slime/elements';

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
    // Each pair covers one district, from the landing to the island's inner landmark.
    const districts=[0,2,4,6].map(start=>shuffle([start,start+1],date+island+start)[0]);
    const slots=shuffle(districts,date+island+'-places');
    const pool=shuffle(roster.filter(p=>p.island===island),date+island);
    pool.sort((a,b)=>(book.lastSeen[a.id]??'').localeCompare(book.lastSeen[b.id]??''));
    pool.slice(0,4).forEach((p,i)=>{visits.push({id:p.id,island,slot:slots[i]});book.lastSeen[p.id]=date;});
  }
  book.visits=visits;book.date=date;return visits;
}
export function meetPerson(life:LifeData,id:string,date:string,random=Math.random){
  const book=journal(life);
  if(!personById.has(id)||book.known[id])return false;
  book.known[id]={date,element:Math.min(5,Math.floor(random()*6))};
  changeShells(life,3,'earn');return true;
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
  changeShells(life,8,'earn');return 8;
}
