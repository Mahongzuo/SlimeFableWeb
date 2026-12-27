import type {SaveData} from '../game/save-codec';
import {ecologyById} from '../home/ecology/catalog';
import {animals} from '../star/species';
import {ITEMS} from '../life/catalog';
import {specialties,isKeepsake,specialtyById} from '../../content/atlas-goods';
import {planets} from '../star/catalog';
import {regions,name,tr as l} from '../world-atlas/core/catalog';
import {courseFor} from '../world-atlas/core/classic';
import {keys} from '../world-atlas/ninth/progress';
import {stories} from '../world-atlas/ninth/stories';
import {cityKeys} from '../world-atlas/china/progress';
import {books,say} from '../world-atlas/china/stories';
import {titles,paid,label} from '../home/islands/glass/holiday/diary';
import {sites,nameOf,read} from '../whale-post/book';
import {tx} from '../i18n/locale';
import {choose,mark,projects,type JourneyState,type Project} from './state';

export {projects,l};
export const meta = {
  porch:['远行亭','Wayfarers’ pavilion','挂风铃与纪念物，放飞北京纸鸢','Hang a chime or keepsake and fly your Beijing kite','完成北京放飞和沧阙岛万鸢原，再在亭前追风','Fly in Beijing and at Cangque’s kite field, then chase the wind here'],
  market:['风物集市','Market','摆出当地作物和各地美食，邀请居民试吃','Serve local produce and food from your travels','收集两个地区的美食，办一次试吃','Collect food from two regions and host a tasting'],
  park:['伙伴乐园','Companion garden','伙伴陪你寻找藏在广场的宝贝','Follow a friend to hidden treasures','观察三种不同动物，和伙伴寻宝','Observe three species and go treasure hunting'],
  music:['海风音乐台','Sea stage','为居民演奏旅途中收集的曲子','Play the music you brought home','首演花园夜曲，录下任意一条美国音轨，回港合奏','Perform Garden Nocturne, record a US track and play together here'],
  sky:['星光观测台','Starlight dome','把星球和居民投映到港口夜空','Project worlds and their inhabitants over the quay','记录向阳星三种居民和采集物，再观察另一颗星并放映','Log all three Sun residents and a sample, visit another habitat and project here'],
  fair:['万象庆典广场','Festival square','自选装饰、主题和节目，召集大家赴会','Pick décor, a theme and an act, then gather everyone','初建五处设施，举办庆典','Build all five other sites and host a festival'],
} as const;
export const title=(p:Project)=>l(meta[p][0],meta[p][1]);
export const desc=(p:Project)=>l(meta[p][2],meta[p][3]);
export const order=(p:Project)=>l(meta[p][4],meta[p][5]);
export const nocturne='palace/nocturne';
export const night=(s:SaveData)=>(s.life.records[nocturne]??0)>=3;
export function won(s:SaveData,id:string){
  const c=courseFor(id);
  return c?!!s.worldAtlas?.classic?.[id+'/'+c.key]:(s.worldAtlas?.cities?.[id]?.completions??0)>0;
}
export function theme(id:string){
  const i=cityKeys.indexOf(id),u=keys.indexOf(id),c=courseFor(id);
  return i>=0?say(books[i].main):u>=0?l(...stories[u].title):c?l(...c.title):id;
}
export function surveyed(s:SaveData,id:string){
  const found=Object.keys(s.life.stars?.[id]?.found??{});
  return {animals:found.filter(k=>k.startsWith('alien-')).length,sample:found.some(k=>!k.startsWith('alien-'))};
}
export interface Exhibit {id:string;name:string}
export type Portfolio=Record<Project,Exhibit[]>;
/** Project old and new achievements from the same authoritative scores. */
export function discovery(s:SaveData,j:JourneyState):Portfolio {
  const out:Portfolio={porch:[],park:[],market:[],sky:[],music:[],fair:[]};
  const add=(p:Project,id:string,name:string)=>out[p].push({id,name});
  // Home activities also create exhibits. Preserve all travel and gate collections.
  const records=s.life.records;
  if(records['harvest/kite']||records['neighbor-kite'])add('porch','local-kite',l('阿筝的风向签','Zheng’s wind ribbon'));
  if(records['harvest/drum']||records['neighbor-drum'])add('music','local-drum',l('冬冬的鼓点','Dong’s drum beat'));
  if(records['harvest/sky']||s.life.home?.fishing?.perfectCatches)add('sky','local-sky',l('水面星影','Stars in the water'));
  if(j.steps>=4)add('porch','chime',l('风铃','Wind chime'));
  if(night(s)){
    add('music','nocturne',l('花园夜曲','Garden Nocturne'));
    add('porch','lamp',l('花园灯','Garden lantern'));
  }
  for(const r of regions)if(won(s,r.id)){
    add('porch',r.id,name(r)+' · '+(r.id===cityKeys[0]?l('燕形纸鸢','Swallow kite'):theme(r.id)));
    const i=keys.indexOf(r.id);
    if(i>=0)add('music',r.id,l(...stories[i].sound));
  }
  for(const site of sites)if(read(s.life,'paid/'+site.id))add('porch','whale/'+site.id,nameOf(site.id));
  titles.forEach((v,i)=>{if(paid(s.life,i))add('porch','glass/'+i,label(v))});
  for(const g of specialties)if(s.life.dex[g.id])add(isKeepsake(g.id)?'porch':'market',g.id,l(g.zh,g.en));
  for(const k of Object.keys(s.life.dex)){
    const it=ITEMS[k];
    if(it?.kind==='crop'||it?.kind==='food')add('market',k,tx(it.name));
    if(it?.kind==='critter'||k.startsWith('ecology-')||k.startsWith('alien-'))
      add('park',k,tx(it?.name??ecologyById.get(k.slice(8))?.name??animals.find(v=>v.id===k)?.name??'野外观察'));
  }
  if(records['harvest/crop']&&!out.market.length)add('market','local-harvest',l('初收菜篮','First harvest'));
  if(records['harvest/kite']&&!out.park.length)add('park','local-wind',l('风车公园小聚','Windmill Park gathering'));
  for(const a of s.life.home?.ranch?.animals??[]){
    const id='pet/'+a.speciesId;
    if(!out.park.some(q=>q.id===id))add('park',id,a.name);
  }
  for(const p of planets){
    const v=surveyed(s,p.id);
    if(v.animals)for(const a of animals.filter(a=>a.home===p.id&&s.life.stars?.[p.id]?.found[a.id])){
      if(!s.life.dex[a.id])add('park',a.id,tx(a.name));
    }
    if(v.animals||v.sample)add('sky',p.id,tx(p.name)+' · '+v.animals+'/3');
  }
  for(const id of s.completed)if(/^[\w-]+$/.test(id))add('porch','gate/'+id,l('时光印记','Time imprint')+' '+id);
  for(const p of projects)if(p!=='fair'&&j.levels[p])add('fair',p,title(p));
  return out;
}
export function selected(j:JourneyState,out:Portfolio,p:Project){
  return out[p].find(v=>v.id===j.choices['show/'+p]?.value)??out[p][0];
}
export function commission(s:SaveData,p:Project,out:Portfolio){
  const sun=surveyed(s,'sun');
  switch(p){
    case 'porch':return won(s,cityKeys[0])&&!!read(s.life,'paid/kite');
    case 'market':return new Set(specialties.filter(g=>!isKeepsake(g.id)&&s.life.dex[g.id]).map(g=>g.region)).size>=2;
    case 'park':return out.park.filter(v=>!v.id.startsWith('pet/')).length>=3;
    case 'music':return night(s)&&out.music.some(v=>keys.includes(v.id));
    case 'sky':return sun.animals===3&&sun.sample&&out.sky.some(v=>v.id!=='sun'&&surveyed(s,v.id).animals>0);
    case 'fair':return out.fair.length===5;
  }
}
export function gate(j:JourneyState,p:Project,out:Portfolio){
  const stage=j.levels[p]??0, need=(p==='fair'?[3,5,5]:[1,3,6])[stage]??0;
  // Different dishes from one city can all be shown, but count as one source.
  const count=new Set(out[p].map(v=>specialtyById.get(v.id)?.region??v.id)).size;
  const ready=count>=need, signed=j.marks.includes('order/'+p);
  return {stage,need,count,ready,signed,build:stage<3&&ready&&(stage!==2||signed)};
}
export function build(j:JourneyState,p:Project,out:Portfolio){
  const g=gate(j,p,out);
  if(!g.build)return false;
  j.levels[p]=g.stage+1;
  if(!g.stage)choose(j,'show/'+p,out[p][0].id);
  if(p==='porch'&&j.steps===4)j.steps=5;
  return true;
}
export function finishEvent(s:SaveData,j:JourneyState,p:Project,out:Portfolio){
  if(!j.levels[p])return false;
  mark(j,'event/'+p);
  if(commission(s,p,out))return mark(j,'order/'+p);
  return false;
}
