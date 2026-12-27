import type {SaveData} from '../game/save-codec';
import type {RoutineActionKind} from '../life/state';
import {ITEMS} from '../life/catalog';
import {ELEMENT_ORDER} from '../slime/elements';
import type {FirstCast,SkillSlot} from '../slime/skills';
import {mark,type JourneyState} from './state';
import {l} from './projects';
import {islandIds} from './guide';

export const has=(j:JourneyState,name:string)=>j.marks.includes('first/'+name);
export const remember=(j:JourneyState,name:string)=>mark(j,'first/'+name);
export const slots:SkillSlot[]=['E','R','Q'];
export const trialId=(el:number,slot:SkillSlot)=>'cast/'+el+'/'+slot;
export function trials(get:()=>JourneyState,eligible:()=>boolean,sync:()=>void,save:()=>void):FirstCast{
  return {
    available:(el,slot)=>eligible()&&!has(get(),trialId(el,slot)),
    spend(el,slot){
      sync();
      if(!eligible()||!remember(get(),trialId(el,slot)))return false;
      remember(get(),'element/'+el);
      remember(get(),'skill');save();return true;
    }
  };
}
export const routineFacts:Partial<Record<RoutineActionKind,string>>={
 farm_water:'water',farm_element:'tend',farm_harvest:'harvest',fish_catch:'fish',
 cook_dish:'cook',orchard_action:'orchard',artisan_work:'craft',pet_care:'care',
 wildlife_meet:'animal',ecology_spot:'animal',marine_spot:'marine',people_meet:'person',
 people_duel:'duel',sport_match:'sport',home_build:'build'
};
export const badges=[
 ['designer','我的第一件作品','First design'],['switch','初次变幻','First transformation'],['six','六色凝露','Six colours'],['all','小小魔法师','Little mage'],
 ['plant','一颗希望','A seed of hope'],['harvest','丰收的喜悦','First harvest'],['fish','鱼儿上钩','First catch'],
 ['pet','最好的朋友','Best friends'],['sport','第一场比赛','First match'],['deep','水下的新世界','Beneath the waves'],
 ['sail','扬帆起航','Set sail'],['island','远方来客','Island visitor'],['planet','星空之下','Under the stars'],
 ['summon','并肩作战','Side by side'],['build','我的家','My home'],['atlas','世界初探','World traveller'],
 ['cook','第一道菜','First dish'],['craft','开工啦','At the workshop'],['person','有朋自远方来','New friends'],
 ['animal','林间相遇','Wild encounter'],['gate','穿越时光','Through time'],['kite','纸鸢穿环','Wind ring']
] as const;
export const titles=[
 ['designer','小小建筑师','Junior architect'],['six','六色凝露','Six colours'],['harvest','小小农场主','Little farmer'],['fish','凝露港钓手','Harbour angler'],
 ['sail','海洋探险家','Ocean explorer'],['care','伙伴训练师','Companion trainer'],['sport','球场新星','Rising star'],['planet','星际旅行家','Star traveller']
] as const;
export function worn(j:JourneyState){
 const t=titles.find(([id])=>id===j.choices.title?.value&&has(j,id));
 return t?l(t[1],t[2]):'';
}
/** Only import verifiable accomplishments. Never infer skill usage from the equipped form. */
export function collectFacts(s:SaveData,j:JourneyState){
 const a=s.life,h=a.home,seen=Object.keys(a.dex);
 const add=(id:string,value:unknown)=>{if(value)remember(j,id)};
 add('plant',Object.values(a.plots).some(Boolean));
 add('harvest',a.cropHarvestRevision||seen.some(k=>ITEMS[k]?.kind==='crop'));
 add('fish',seen.some(k=>ITEMS[k]?.kind==='fish'));
 add('pet',h?.ranch?.starter==='claimed'||h?.ranch?.animals.length);
 add('care',h?.ranch?.animals.some(p=>p.lastPetDay||p.lastFedDay));
 add('build',h?.placed?.length||h?.voxels?.length);
 add('designer',h?.placed?.some(p=>p.house));
 add('person',Object.keys(a.people?.known??{}).length);
 add('sport',a.sports?.matches);
 add('sail',a.records['voyage-distance']||a.sailing?.run?.farthest);
 add('animal',seen.some(k=>k.startsWith('ecology-')||ITEMS[k]?.kind==='critter'));
 add('planet',Object.keys(s.starTravel?.visits??{}).length||j.marks.some(k=>k.startsWith('visit/')&&a.stars?.[k.slice(6)]));
 add('island',islandIds.some(k=>j.marks.includes('visit/'+k)));
 add('atlas',s.worldAtlas?.recent.length||j.marks.some(k=>k.startsWith('visit/world-slices/')));
 add('gate',s.completed.length||s.visited.length);
 add('six',ELEMENT_ORDER.every(el=>has(j,'element/'+el)));
 add('all',ELEMENT_ORDER.every(el=>slots.every(slot=>has(j,trialId(el,slot)))));
 for(const task of a.dailyRoutine?.tasks??[]){
   const fact=routineFacts[task.kind];if(fact&&task.progress>0)remember(j,fact);
 }
}
