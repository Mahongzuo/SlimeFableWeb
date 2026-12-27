import {freeRation} from './welcome';
import {capacityProgress, changeShells, initializeWallet} from './shell-wallet';
import {ensureHome, type AdoptedAnimal, type LifeData} from './state';
import {starterIds} from './companion-catalog';
import {RANCH_SPECIES_MAP} from './ranch';

import {beijingDay} from './clock';

export const DAY = 86400000;
export function initializeCare(life: LifeData, now = Date.now()) {
  initializeWallet(life);
  const ranch = ensureHome(life).ranch!;
  if ((ranch.animals.some(a=>!a.care||a.id.startsWith('first-'))||ranch.memorials?.some(a=>a.id.startsWith('first-'))) && ranch.starter!=='claimed') ranch.starter = 'claimed';
  let following = false;
  for (const a of ranch.animals) {
    a.care ??= {born:now-10*DAY,due:now+DAY,reserve:0,rescueMs:0,notified:false};
    if (a.following && following) a.following = false;
    following ||= !!a.following;
  }
  return ranch;
}
export function newCare(now: number, reserve = 0) {
  return {born:now,due:now+DAY,reserve,rescueMs:0,notified:false};
}
export function maturity(a:AdoptedAnimal,now=Date.now()){
  const c=a.care;
  if(!c)return 1;
  const age=Math.max(0,(now-c.born)/DAY);
  const progress=(age+(c.outings?.length??0)+(c.tending?.length??0)/3)/7;
  return Math.min(age<3?.95:1,progress);
}
export function awardCare(a:AdoptedAnimal,kind:'outings'|'tending',day=beijingDay()){
  const c=a.care;
  if(!c||c[kind]?.includes(day))return false;
  if(kind==='outings'){
    if(!a.following||c.lastTrip&&c.lastTrip>=day)return false;
    c.lastTrip=day;a.affection=Math.min(500,a.affection+15);
  }
  // Only the first seven bonuses affect growth. Last outing tracks adult affection.
  if((c[kind]?.length??0)<7)(c[kind]??=[]).push(day);
  return true;
}
export function growth(a:AdoptedAnimal,now=Date.now()){
  const size=RANCH_SPECIES_MAP[a.speciesId]?.size??1;
  const start=Math.max(.60/size,.8),end=Math.max(.90/size,1.5),p=maturity(a,now);
  return p===1?end:start+(end-start)*p*(1.6-.6*p);
}
export function petAsset(a: AdoptedAnimal, now = Date.now()) {
  if (maturity(a,now)>=1) {
    if (a.speciesId==='ranch-chick') return 'ranch-hen';
    if (a.speciesId==='ranch-duckling') return 'ranch-pekin-duck';
  }
  return a.speciesId;
}
export function claimStarter(life: LifeData,id: string,now = Date.now()) {
  const ranch = initializeCare(life,now), sp = RANCH_SPECIES_MAP[id];
  if (!starterIds.includes(id) || !sp || ranch.starter==='claimed' || ranch.animals.length>=capacityProgress(life).total) return false;
  for(const animal of ranch.animals)animal.following=false;
  ranch.starter='claimed';
  if (!ranch.discovered.includes(id)) ranch.discovered.push(id);
  ranch.animals.push({id:'first-'+now.toString(36),speciesId:id,name:sp.name,adoptedAt:now,affection:60,mood:100,following:true,care:newCare(now,2)});
  return true;
}
export function mealState(a: AdoptedAnimal,now=Date.now()) {
  if (!a.care || now<a.care.due) return '饱足';
  return now-a.care.due>=DAY?'休养':'饥饿';
}
export function feedNow(a: AdoptedAnimal,now=Date.now()) {
  if (!a.care) return;
  a.care.resting=false; a.care.due=now+DAY; a.care.notified=false; a.care.rescueMs=0; a.mood=100;
}
export function buyRation(life: LifeData,id:string,now=Date.now()) {
  settleMeals(life,now);
  const a=life.home?.ranch?.animals.find(a=>a.id===id);
  if (!a?.care || (mealState(a,now)==='饱足' && a.care.reserve>=3))return false;
  if(freeRation(life))life.records['welcome-used/ration']=1;
  else if(!changeShells(life,-3,'spend','ranch'))return false;
  if (mealState(a,now)==='饱足') a.care.reserve++;
  else feedNow(a,now);
  awardCare(a,'tending',beijingDay(now));
  restoreFollow(life,a);
  return true;
}
export function settleMeals(life:LifeData,now:number) {
  const ranch=initializeCare(life,now);
  for (const a of ranch.animals) {
    const c=a.care!;
    const used=Math.min(c.reserve,Math.max(0,1+Math.floor((now-c.due)/DAY)));
    c.due+=used*DAY; c.reserve-=used;
  }
  return ranch;
}
export function restoreFollow(life:LifeData,a:AdoptedAnimal){
  if(!a.care?.resumeFollow||a.care.resting)return;
  if(!life.home?.ranch?.animals.some(p=>p.following))a.following=true;
  a.care.resumeFollow=false;
}
/** Settle offline meals once. No elapsed play timer or removal of an animal. */
export function settleRest(life:LifeData,now=Date.now()){
  const animals=life.home?.ranch?.animals??[];
  if(!animals.some(a=>!a.care||(!a.care.resting&&now>=a.care.due)))return false;
  let changed=false;
  for(const a of initializeCare(life,now).animals){
    const c=a.care!;
    if(c.reserve>0&&now>=c.due)changed=true;
  }
  for(const a of settleMeals(life,now).animals){
    const c=a.care!;
    if(c.resting||mealState(a,now)!=='休养')continue;
    // Paused production is independent of the player’s choice of companion.
    c.resting=true;c.resumeFollow=false;c.rescueMs=0;c.notified=false;changed=true;
  }
  return changed;
}

/** Preserve the single free slot and never add a second payout for the same day. */
export function mergeCompanions(life:LifeData,incoming:LifeData){
  const other=incoming.home?.ranch;
  if(!other)return;
  const ranch=ensureHome(life).ranch!;
  const departed=new Set([...(other.memorials??[]),...(ranch.memorials??[])].map(a=>a.id));
  if(other.memorials?.length){
    ranch.memorials=[...new Map([...(other.memorials??[]),...(ranch.memorials??[])].map(a=>[a.id,a])).values()];
    ranch.animals=ranch.animals.filter(a=>!departed.has(a.id));
  }
  if(other.starter==='claimed'){
    const first=other.animals.find(a=>a.id.startsWith('first-'));
    if(first&&!departed.has(first.id)&&!ranch.animals.some(a=>a.id.startsWith('first-'))&&ranch.starter!=='claimed'){
      const copy=structuredClone(first);
      if(ranch.animals.some(a=>a.following))copy.following=false;
      ranch.animals.push(copy);
      if(!ranch.discovered.includes(copy.speciesId))ranch.discovered.push(copy.speciesId);
    }
    ranch.starter='claimed';
  }else if(other.starter==='later')ranch.starter??='later';
  for(const a of ranch.animals){
    const b=other.animals.find(q=>q.id===a.id);
    if(!b?.care||!a.care)continue;
    a.affection=Math.max(a.affection,b.affection);
    for(const key of ['outings','tending'] as const)
      a.care[key]=[...new Set([...(a.care[key]??[]),...(b.care[key]??[])])].sort().slice(0,7);
    if((b.care.lastTrip??'')>(a.care.lastTrip??''))a.care.lastTrip=b.care.lastTrip;
    for(const k of ['lastPetDay','lastFedDay','lastProduceDay'] as const)if((b[k]??'')>(a[k]??''))a[k]=b[k];
    if(b.care.due>a.care.due)Object.assign(a.care,{due:b.care.due,reserve:b.care.reserve,resting:b.care.resting});
  }
}
