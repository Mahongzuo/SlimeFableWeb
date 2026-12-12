import {phase} from '../life/farming';
import {CROPS} from '../life/catalog';
import type {SaveData} from '../game/save-codec';
import type {MapMarker} from '../home/people/map';
import type {Vec} from '../slime/types';
import {has} from './first';
import {goal} from './guide';
import {l} from './projects';
import type {JourneyState,Project} from './state';

export const touch=()=>matchMedia('(pointer:coarse)').matches;
export function farmAdvice(s:SaveData,id:string){
 const a=s.life,p=a.plots[id],now=Date.now();
 switch(phase(p,now)){
 case 'empty':return !a.records['gift-seeds']?l('在空田领取种子，再选一种播种。','Claim seeds at an empty bed, then sow one.'):
 Object.keys(CROPS).some(k=>a.bag[k]>0)?l('点空田互动，选一种种子。','Interact with an empty plot and pick a seed.'):l('种子用完了，去梯田入口的种子铺补货。','Refill at the terrace seed shop.');
 case 'ripe':return l('可以收获了！去小厨试试新食材。','Harvest now. Take the produce to the kitchen.');
 case 'withered':return l('先清理枯苗，再试一种作物。','Clear the wilted plant and sow another.');
 default:return p?.weeds?l('试试用火除草。','Try fire to remove weeds.'):p&&p.watered>now?l('泥土还湿着，先去西边果园看看。','Still damp. Visit the orchard to the west.'):l('切到水属性，给幼苗浇水，湿润时间翻倍。','Switch to water and irrigate for twice as long.');
 }
}
export function activities(s:SaveData,j:JourneyState,markers:MapMarker[],pos:Vec,yaw:number){
 const rows:{g:ReturnType<typeof goal>;key:string;distance:number;score:number}[]=[];
 const seen=new Set<string>();
 for(const m of markers){
   if(m.island&&m.island!=='home'||seen.has(m.id))continue;
   const id=m.id,x=m.position[0]-pos[0],z=m.position[2]-pos[2],distance=Math.hypot(x,z);
   const add=(key:string,caption:string,hint:string,project:Project='park')=>{
     seen.add(id);
     const done=has(j,key),score=distance+(x*Math.sin(yaw)+z*Math.cos(yaw))*.34+(done?18:0);
     rows.push({key,g:goal(id,caption,hint,project,done),distance,score});
   };
   if(id==='farm-seeds')add('plant',l('梯田种子铺','Terrace seed shop'),l('买一包种子，带到空田播种。','Buy seeds, then sow at an empty plot.'),'market');
   else if(id.startsWith('farm-'))add(has(j,'plant')?'harvest':'plant',l('一颗种子的旅行','From seed to supper'),farmAdvice(s,id),'market');
   else if(id.startsWith('fish-'))add('fish',l('第一条鱼','First catch'),l('在钓台互动抛竿，等浮漂下沉再提竿。','Cast from the pier. Reel in when the float dips.'),'market');
   else if(id.startsWith('sports-'))add(id==='sports-swim'?'race':'sport',l('来一场友谊赛','A friendly match'),id==='sports-swim'?l('池边选游泳，跟着起跑信号出发。','Start at the pool and wait for the signal.'):l('场边互动选比赛，先试一次传球或击球。','Join at the sideline. Try a pass or a hit.'));
   else if(id==='star-pad')add('planet',l('乘星芽号出发','Board the starship'),l('登舱升空，选向阳星降落，找双耳太阳兽。','Launch and land on Sun. Find a twin-eared sun beast.'),'sky');
   else if(id==='harbor-dock'||id==='active-slime-boat')add('sail',l('沿柳岸出海','Set sail'),l('从舷梯登船，试着掌舵，再靠岸看看。','Board the boat, take the helm and dock.'),'porch');
   else if(id==='outer-chart')add('island',l('海的另一边','Across the sea'),l('在航图选一座岛，水晶宫有一场花园夜曲。','Pick an island. A nocturne awaits at Crystal Palace.'),'music');
   else if(id==='wild-home')add('summon',l('守护凝露岛','Defend the island'),l('靠近入侵点挑战，胜利后尝试收服和召唤。','Challenge the invasion. Befriend and summon a defeated foe.'));
   else if(id==='practice')add('practice',l('试试元素组合','Try a combo'),l('对准木桩，先用水再换雷攻击。','Hit the dummy with water, then lightning.'));
   else if(id==='cook-stove')add('cook',l('小厨开张','First serving'),l('在小厨选择已有食材，掌握火候再装盘。','Pick ingredients, watch the heat and serve.'),'market');
   else if(id==='forest-treehouse')add('cling',l('林间高处','Above the trees'),l('沿树屋木梯向上，试试从高处滑翔。','Climb the treehouse ladder and glide down.'));
   else if(id==='park-rings')add('rings',l('蘑菇环跑酷','Mushroom run'),l('从起点穿环。连跳两次，再跳一次撑伞。','Cross the rings. Double jump, then jump again to glide.'));
   else if(id.startsWith('time-gate-'))add('gate',l('穿过时光门','Step through time'),l('在门口选玩法，按当前关卡目标行动。','Choose a mode at the gate and follow the stage goal.'),'porch');
   else if(m.kind==='unknown'&&distance<8)add('person',l('认识新朋友','Meet a visitor'),l('靠近交谈，认识后再邀请同行。','Talk to the visitor, then invite them along.'));
   else if(id.startsWith('preserve-')&&distance<18)add('animal',l('在草丛里找朋友','Wild neighbours'),l('慢慢靠近动物，观察并记录足迹。','Approach slowly and record a sighting.'));
 }
 return rows.sort((a,b)=>a.score-b.score);
}
export function followups(){
 return {
  plant:l('小苗冒头了！换成水属性，照料刚种下的幼苗。','A sprout! Switch to water to tend it.'),
  water:l('湿润的土壤让它生长。先逛逛，成熟时再回来。','Let it grow. Explore while the soil is moist.'),
  harvest:l('第一次丰收！去凝露小厨试菜，或在手账工坊加工。','First harvest! Cook or process it in the journal workshop.'),
  orchard:l('鲜果入袋。试试搭一座自己的果园。','Fresh fruit! Plant an orchard of your own.'),
  fish:l('鱼谱里有了第一条鱼！在柳岸登船，去找远海的鱼。','First fish logged! Board at Willow Pier to fish farther out.'),
  sport:l('第一次完赛！下一场，试试邀请认识的朋友。','First finish! Invite a friend next time.'),
  pet:l('从今天起，它会陪你一起冒险。','A new friend joins your journey.'),
  practice:l('命中了！在地图找入侵事件，挑战后可以收服伙伴。','A hit! Find an invasion on the map and tame a companion.'),
  sail:l('掌舵成功！打开航图，选一座外岛靠岸。','At the helm! Choose an island to dock at.'),
  build:l('家园留下了你的作品。去建造灵感试试设计一个小院。','Make it yours. Try a courtyard in Design ideas.'),
  designer:l('作品完成！小小建筑师称号已收入手账。','Design complete! Junior architect is in your journal.'),
  map:l('选地点追踪，点亮支锚后可以快速重访。','Track a destination and light beacons for quick returns.'),
  track:l('想走得更远？在地图里打开世界地图册，挑一座城市。','Want to go farther? Pick a city in the World Atlas.'),
  clone:touch()?l('试试召回分身，时光门里还有分身机关。','Recall the clone. Try the puzzles in the gates.'):l('按住 X 收回分身，时光门里还有分身机关。','Hold X to recall the clone. Try the gate puzzles.')
 };
}
