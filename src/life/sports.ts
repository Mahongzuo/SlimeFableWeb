import type {LifeData} from './state';
import {changeShells} from './shell-wallet';
import {RANCH_SPECIES_MAP} from './ranch';
import {personById} from '../../content/people';

export const disciplines=['football','basketball','tennis','badminton','swim'] as const;
export type Sport=typeof disciplines[number];
export const sportsNames:Record<Sport,string>={football:'足球',basketball:'篮球',tennis:'网球',badminton:'羽毛球',swim:'游泳'};
export const sportHelp:Record<Sport,string>={
  football:'5 对 5，朝右门进攻。开球有 3.5 秒观察，移动选青环队友，青色箭头和距离提示画外接应点。轻点 F 传到跑动前方。靠近球门按住 F，指针进绿区松手踢弧线重炮。空格变向护球。队友持球时跑向空位按 F 要球，传出后 3 秒内向接球队友要回可二过一加速。防守按 F 滑铲。门将扑脱后追橙圈补射。整球越线得分，出界按提示重开。快赛先得 3 球胜。标准赛打满 3 分钟，平分后下一球决胜。',
  basketball:'3 对 3 共用东篮，先得 11 分胜。换手先带球或传到三分线外。轻点 F 传给青环队友，按住 F 进绿区松手投篮。脚下红环代表贴防，传球或空格变向拉开空位。队友持球按 F 要球。传出后 3 秒内向接球队友要回可加速，接球 0.9 秒内绿区加宽。连中两次也会加宽。突破中靠近篮筐按 F 暴扣。贴近对手，运球低时按 F 抢断。连续抢断更难，扑空后及时回防。被盖后对手可能虚晃，连续被盖还会快传，注意跟防接球人。黄环时跟住横移，橙环收紧变红时靠近按空格盖帽。到橙色落点圈起跳摘板。踩线算两分，线外三分。',
  tennis:'单打抢七，需领先两分。9 平后下一分决胜。点 F 对角发球，按住 F 看靶标，绿区松手强发。默认打外角，可用移动键或摇杆将靶标移向中线的 T 点。对方没接到算 ACE，一发失误可重发。接发先等一次落地。跑向落点，可提前点 F 备拍，稍早或稍晚出手可得 GOOD。也可按住 F 蓄力，看弧线用方向瞄准双圈靶，来球双环闪金时松开 F 打精准上旋。前场后退加空格切削，后场空格高吊。远球临近落地按空格鱼跃，专注足够会消耗 35% 慢放救球。金色大圈时可上前按空格扣杀，已按住 F 时看金环松手。第 7 拍起体力消耗加快，精准抽向两侧或扣杀更容易得分。满专注扣杀或蓄力至 75% 自动绝杀。',
  badminton:'单打或双打，11 分领先两分胜，15 分封顶。点 F 对角发球，按住 F 看靶标，绿区松手强发。默认打外角，可用移动键或摇杆将靶标移向中线的 T 点。对方没接到算 ACE。落地丢分，赶到圈边提前轻点 F 备拍回高远球，稍早或稍晚出手可得 GOOD。对拉超过 8 拍后体力消耗加快，高远球容易打短。按住 F 蓄力，看弧线瞄准空当，来球双环闪金时松开 F 精准平抽。空格在网前轻吊，高球起跳扣杀，远球临落地鱼跃救球。有 35% 专注时鱼跃自动消耗并慢放。大金圈是机会球，可上前按空格重杀，已按住 F 时看金环松手。满专注扣杀或蓄力至 75% 自动烈风重杀。',
  swim:'红帽是你。自由泳节拍快，蝶泳爆发强，蛙泳省体力。绿灯响哨按空格跃入，抢跳延迟 0.28 秒。选 50 米游两趟或 100 米游四趟，分别记纪录。按住 F 匀速游，每趟 25 米，到壁空格蹬壁，最后游回起点触壁完赛。每次潜泳可点 F 两次踢海豚腿，在 3.2–4.7 米按空格破水，错过会自动上浮。水滴过绿区点 F，连续命中加速，漏拍断连，抢拍连点推进弱。潜泳和转身时看金色区，入区按空格破水或滚翻。错过滚翻可到壁后蹬壁。疲劳时按提示空格换气。触屏按住划水时，可用另一指点亮起的动作键。最后 10 米追青色纪录线，无纪录时 50 米参考 18.5 秒，100 米参考 38.5 秒。跟在同向邻道后方 0.6–2.4 米可借尾流省力 22%。',
};
export type SwimStyle='freestyle'|'butterfly'|'breaststroke';
export interface SwimStyleSpec {
  id:SwimStyle;name:string;summary:string;cycleSec:number;sweetHalf:number;
  baseSpeed:number;perfectBoost:number;glideDrag:number;fatigueScale:number;
}
export const SWIM_STYLES:Record<SwimStyle,SwimStyleSpec>={
  freestyle:{id:'freestyle',name:'自由泳',summary:'节奏明快，连击极速高',cycleSec:.50,sweetHalf:.34,baseSpeed:1,perfectBoost:.46,glideDrag:.68,fatigueScale:1},
  butterfly:{id:'butterfly',name:'蝶泳',summary:'波浪强爆发，耗体偏高',cycleSec:.68,sweetHalf:.27,baseSpeed:1.013,perfectBoost:.64,glideDrag:.56,fatigueScale:1.24},
  breaststroke:{id:'breaststroke',name:'蛙泳',summary:'长滑行省体力，后程稳健',cycleSec:.78,sweetHalf:.28,baseSpeed:.978,perfectBoost:.42,glideDrag:.42,fatigueScale:.72},
};
export type SwimDistance=50|100;
const recordKey:Record<Sport,string>={
  football:'sports-pb-football-goals',basketball:'sports-pb-basketball-green',
  tennis:'sports-pb-rally',badminton:'sports-pb-rally',swim:'sports-pb-swim-ms'
};
const bestKey=(sport:Sport,meters:SwimDistance)=>sport==='swim'&&meters===100?'sports-pb-swim-100-ms':recordKey[sport];
export function sportBest(life:LifeData,sport:Sport,meters:SwimDistance=50):number|undefined{
  const value=life.records[bestKey(sport,meters)];
  return Number.isSafeInteger(value)&&value>0?value:undefined;
}
export function updateSportBest(life:LifeData,sport:Sport,value:number,meters:SwimDistance=50){
  const previous=sportBest(life,sport,meters);
  const isNewBest=Number.isSafeInteger(value)&&value>0&&
    (previous===undefined||(sport==='swim'?value<previous:value>previous));
  if(isNewBest)life.records[bestKey(sport,meters)]=value;
  return {isNewBest,previous,best:isNewBest?value:previous??0};
}
export interface SportsLog {site?:number; ability:number; day:string; trained:number; matches:number}
export function sportsLog(life:LifeData):SportsLog {
  return life.sports??={ability:50,day:'',trained:0,matches:0};
}
export const trainingToday=(log:SportsLog,day:string)=>day===log.day?log.trained:0;
export function reward(sport:Sport,rank:number) {
  if(sport==='swim')return [8,5,4,3,3,3][Math.max(0,Math.min(5,rank-1))];
  const pair={football:[18,6],basketball:[14,5],tennis:[10,3],badminton:[10,3]}[sport];
  return pair[rank===1?0:1];
}
export const NINGLU_CUP_TIERS = [
  {tier: 1, name: '凝露铜杯', bonus: 15},
  {tier: 2, name: '凝露银杯', bonus: 25},
  {tier: 3, name: '凝露金杯', bonus: 40},
] as const;

export function cupProgress(life: LifeData, sport: Sport): number {
  return Math.min(3, life.records['sports-cup-' + sport] ?? 0);
}

export function settleSport(life:LifeData,sequence:number,sport:Sport,rank:number,day:string){
  const log=sportsLog(life);
  if(sequence!==log.matches+1 || !Number.isInteger(rank)||rank<1||rank>(sport==='swim'?6:2))return null;
  const shells=reward(sport,rank),before=log.ability;
  if(!changeShells(life,shells,'earn','sport'))return null;
  let cupTitle: string | undefined;
  let cupBonus = 0;
  if (rank === 1) {
    const curTier = cupProgress(life, sport);
    if (curTier < 3) {
      const next = NINGLU_CUP_TIERS[curTier];
      life.records['sports-cup-' + sport] = next.tier;
      changeShells(life, next.bonus, 'earn', 'sport');
      cupTitle = next.name;
      cupBonus = next.bonus;
    }
  }
  if(log.day!==day){log.day=day;log.trained=0;}
  if(log.trained<4){log.trained++;log.ability=Math.min(95,log.ability+1);}
  log.matches=sequence;
  return {before,after:log.ability,shells,rank,cupTitle,cupBonus};
}
export type Traits=[number,number,number,number,number,number];
export const traitNames=['速度','耐力','力量','反应','控球','水性'];
// Speed, endurance, power, reaction, control, swimming. Ratings by playing discipline.
type Entry=[Traits,number[],string];
const visitorIds=['hare','golden-retriever','fox','goat','otter','capybara','duckling','red-panda','snow-fox','deer','mute-swan','great-crested-grebe'];
const profiles:Record<string,Entry>={
  hare:[[5,2,2,4,3,1],[74,60,70,78,49],'第一步快，适合前插抢网。'],
  'golden-retriever':[[4,5,3,4,5,4],[89,78,75,75,76],'耐跑，会拉开角度接应。'],
  fox:[[4,3,2,5,5,2],[76,69,89,83,51],'反应敏锐，擅长截球变线。'],
  goat:[[3,4,5,3,3,1],[71,89,68,67,48],'起跳有力，抢板与后场球出色。'],
  otter:[[3,4,3,5,3,5],[59,57,68,69,89],'入水和转身爆发最快。'],
  capybara:[[2,5,4,2,2,4],[49,53,48,46,79],'起步慢，后半程保持配速。'],
  duckling:[[2,2,1,2,2,4],[47,46,48,48,57],'入门对手，擅长浮水。'],
  'red-panda':[[3,3,3,4,4,2],[64,67,67,72,53],'攻守均衡，落点稳定。'],
  'snow-fox':[[5,4,3,5,4,2],[83,76,84,89,58],'抢网后擅长连续快攻。'],
  deer:[[4,4,4,3,2,2],[68,67,62,63,56],'跑动覆盖范围大。'],
  'mute-swan':[[3,4,3,3,2,5],[54,58,55,53,81],'长距离划水平顺。'],
  'great-crested-grebe':[[3,3,2,4,3,5],[52,50,59,58,72],'转身灵活，擅长追赶。'],
  pheasant:[[4,2,2,4,3,2],[63,57,68,73,48],'反应快，短回合占优。'],
  crane:[[3,4,3,4,4,3],[66,72,77,79,64],'回球稳，擅长照顾网前。'],
  'white-deer':[[5,4,4,3,3,2],[84,74,74,70,54],'长距离冲刺能保留体力。'],
  'nine-deer':[[4,5,4,4,4,2],[85,83,82,84,55],'连续跑动时仍能稳定出球。'],
  'orange-tabby':[[3,2,2,5,4,1],[61,66,76,79,45],'善于预判短球。'],
  chick:[[2,2,1,3,2,1],[46,45,49,51,42],'轻巧灵活，适合初次练习。'],
  'lop-eared-rabbit':[[4,2,2,4,3,1],[68,57,66,72,47],'短距离启动灵敏。'],
  hamster:[[3,2,1,4,2,1],[53,48,54,60,45],'转向灵活，击球力量较小。'],
  'guinea-pig':[[2,3,2,2,2,1],[50,50,51,49,45],'适合慢节奏传接。'],
  hedgehog:[[2,3,2,3,3,1],[52,54,58,56,45],'习惯留在后方稳稳接球。'],
  budgerigar:[[4,2,1,5,3,1],[58,54,70,74,45],'反应敏锐，擅长接短球。'],
  bear:[[2,4,5,2,3,4],[70,85,67,61,70],'力气大，在篮下和泳池都很稳。'],
  'bull-moose':[[3,4,5,2,3,3],[73,84,64,59,62],'长程传球有力，变向稍慢。'],
  'great-horned-owl':[[3,3,3,5,4,1],[62,69,81,82,48],'擅长预判下一拍。'],
  zebra:[[5,4,4,3,2,2],[81,70,65,66,56],'能快速拉开阵型。'],
  'thomsons-gazelle':[[5,3,3,4,3,2],[83,73,72,77,54],'加速抢点很快。'],
  warthog:[[4,3,5,2,2,2],[75,74,59,57,55],'擅长带球推进与强力远射。'],
  'grey-heron':[[3,3,2,4,4,3],[59,67,74,76,62],'网前伸展和截球出色。'],
  chipmunk:[[4,2,1,4,3,1],[60,53,65,68,46],'变向快，远距离击球较弱。'],
  'house-sparrow':[[4,2,1,4,2,1],[56,49,61,65,45],'善于抢短球。'],
  'golden-eagle':[[4,3,4,5,3,1],[78,80,79,85,47],'高点击球有力。'],
};
export interface Athlete {id:string;species:string;name:string;asset:string;size:number;traits:Traits;rating:number;tip:string;personId?:string}
export function entrants(life:LifeData,sport:Sport):Athlete[]{
  const ranch=life.home?.ranch;
  const rows=[...visitorIds.map(s=>'ranch-'+s),...(ranch?.discovered??[])];
  const choices=Array.from(new Set(rows)).map(species=>({species,id:species,name:''}));
  for(const a of ranch?.animals??[])choices.unshift({species:a.speciesId,id:a.id,name:a.name});
  const index=disciplines.indexOf(sport);
  const athletes:Athlete[]=choices.flatMap(c=>{
    const def=RANCH_SPECIES_MAP[c.species];if(!def)return [];
    const fallback:Entry=[[3,3,3,3,3,2],[61,60,61,60,55],'节奏平稳，攻守均衡。'];
    const [traits,ratings,tip]=profiles[c.species.replace('ranch-','')]??fallback;
    if(sport==='swim'&&traits[5]<4)return [];
    return [{...c,name:c.name||def.name,asset:def.asset,size:def.size,traits,rating:ratings[index],tip}];
  });
  const follower=life.people?.following;
  const person=follower && life.people?.known[follower] && personById.get(follower);
  if(person){
    const athlete:Athlete={id:'person-'+person.id,personId:person.id,species:'person',asset:'',size:1.7,name:person.name,traits:[3,3,3,3,3,4],rating:65,tip:'同行伙伴，可选择队伍。'};
    athletes.unshift(athlete);
  }
  return athletes;
}
export function sportLineup(choices:Athlete[],allies:number,opponents:number,champion:boolean){
  const practice=(a:Athlete,b:Athlete)=>Math.abs(a.rating-61.5)-Math.abs(b.rating-61.5);
  const pool=[...choices].sort(champion?(a,b)=>b.rating-a.rating:practice);
  const them=pool.splice(0,opponents).map(a=>a.id);
  return {them,my:pool.sort(practice).slice(0,allies).map(a=>a.id)};
}
export function trainingFactors(rating:number){
  const gain=(rating-50)/10;
  return {speed:1+.03*gain,power:1+.04*gain,fatigue:1-.05*gain,window:1+.05*gain};
}
