import {takeItem, type LifeData} from '../life/state';
import {broods,visitors} from './catalogue';
export {broods};
export type Boss=keyof typeof broods;
export type Species=Boss|typeof broods[Boss][number];
export const bosses=Object.keys(broods) as Boss[];
export type Resident=Exclude<Boss,typeof visitors[keyof typeof visitors]>;
const hosts=new Map<Boss,Resident>(Object.entries(visitors).map(([k,v])=>[v,k as Resident]));
export const regionOf=(b:Boss)=>hosts.get(b)??b as Resident;
export const guestOf=(b:Boss):Boss|undefined=>(visitors as Partial<Record<Boss,Boss>>)[regionOf(b)];
export const residents=bosses.filter(b=>!hosts.has(b)) as Resident[];
export const species=Array.from(new Set<Species>([...bosses,...bosses.flatMap(id=>[...broods[id]])]));
export type RecordPage={seen:number;wins:number;best:number;days:string[];level:number;bonusEssence?:number};
export type WildBook={pages:Partial<Record<Species,RecordPage>>;chosen?:Boss;strollHome?:boolean;changed:number};
const uint=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>0?Number(v):0;
export function readBook(raw:any):WildBook{
  const b:WildBook={pages:{},changed:uint(raw?.changed)};
  if(raw?.strollHome===true)b.strollHome=true;
  for(const id of species){
    const p=raw?.pages?.[id];if(!p)continue;
    const days:string[]=Array.isArray(p.days)?Array.from(new Set<string>(p.days.filter((d:any)=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)))):[];
    const bonus=uint(p.bonusEssence);
    const level=bosses.includes(id as Boss)&&(days.length||bonus)?Math.max(1,Math.min(30,uint(p.level),1+days.length*3+bonus)):0;
    const entry:RecordPage={seen:uint(p.seen),wins:Math.max(days.length,uint(p.wins)),best:uint(p.best),days,level};
    if(bonus>0)entry.bonusEssence=bonus;
    b.pages[id]=entry;
  }
  if(bosses.includes(raw?.chosen)&&b.pages[raw.chosen as Boss]?.level)b.chosen=raw.chosen;
  return b;
}
export const journal=(life:LifeData)=>life.invasion??=readBook(null);
export function mergeBook(a:WildBook|undefined,b:WildBook){
  const x=readBook(a),y=readBook(b);
  for(const id of species){
    const u=x.pages[id],v=y.pages[id];if(!v)continue;
    if(!u){x.pages[id]=v;continue}
    const days=[...new Set([...u.days,...v.days])].sort();
    const bonus=Math.max(u.bonusEssence??0,v.bonusEssence??0);
    const merged:RecordPage={days,level:Math.max(u.level,v.level),wins:Math.max(u.wins,v.wins,days.length),
      best:Math.min(u.best||Infinity,v.best||Infinity),seen:Math.min(u.seen,v.seen)};
    if(bonus>0)merged.bonusEssence=bonus;
    x.pages[id]=merged;
    if(!isFinite(x.pages[id]!.best))x.pages[id]!.best=0;
  }
  if(y.changed>x.changed){x.changed=y.changed;x.chosen=y.chosen;x.strollHome=y.strollHome}
  return x;
}
export function discover(b:WildBook,id:Boss){
  for(const key of [id,...broods[id]])b.pages[key]??={seen:Date.now(),level:0,wins:0,best:0,days:[]};
}
export function finish(b:WildBook,id:Boss,day:string,seconds:number){
  discover(b,id);
  const p=b.pages[id]!,first=!p.days.includes(day);
  if(first)p.days.push(day);
  p.level||=1;
  for(const key of [id,...broods[id]]){
    const page=b.pages[key]!;page.wins++;
    page.best=Math.min(page.best||Infinity,Math.max(1,Math.round(seconds*1000)));
  }
  return first;
}
// Each receipt earns three essences and 30 shared XP; casual repeat wins & Star Candy add bonusEssence.
export function essence(p?:RecordPage){return p?.level?3*p.days.length+(p.bonusEssence??0)-p.level+1:0}
export const xp=(b:WildBook)=>bosses.reduce((n,k)=>n+10*essence(b.pages[k]),0);
export function grantPetBond(b:WildBook,id:Boss,amount=1){
  const p=b.pages[id];if(!p?.level||amount<=0)return false;
  p.bonusEssence=(p.bonusEssence??0)+Math.floor(amount);
  b.changed=Date.now();
  return true;
}
export function feedStarCandyToWild(life:LifeData,id:Boss):{ok:boolean;essence?:number}{
  const b=journal(life);
  const p=b.pages[id];
  if(!p?.level||!takeItem(life,'treat-star-candy',1))return {ok:false};
  grantPetBond(b,id,3);
  return {ok:true,essence:essence(p)};
}
export function raise(b:WildBook,id:Boss){
  const p=b.pages[id];if(!p?.level||p.level>=30||essence(p)<1||xp(b)<10)return false;
  p.level++;return true;
}
export function cycle(day:string){return Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%3}


// Visitors appear only after today's local victory. Taming remains explicit.
export function featured(book:WildBook,id:Boss,day:string,preferred?:Boss):Boss{
  const local=regionOf(id),guest=guestOf(local);
  if(!guest||!book.pages[local]?.days.includes(day))return local;
  if(preferred===guest||preferred===local)return preferred;
  return book.pages[guest]?.days.includes(day)?local:guest;
}
