import type {SaveData} from '../game/save-codec';
import {type Project,type JourneyState} from './state';
import {l,theme,title,night,nocturne,gate,won,type Portfolio} from './projects';
import {type Region,name,regions} from '../world-atlas/core/catalog';
import {courseFor} from '../world-atlas/core/classic';
import {stories} from '../world-atlas/ninth/stories';
import {keys} from '../world-atlas/ninth/progress';
import {cityKeys} from '../world-atlas/china/progress';
import {books,say} from '../world-atlas/china/stories';
import {titles,label,paid} from '../home/islands/glass/holiday/diary';
import {read,sites,nameOf} from '../whale-post/book';
import {isKeepsake} from '../../content/atlas-goods';
import {animals} from '../star/species';
import {planets} from '../star/catalog';
import {tx} from '../i18n/locale';
export type Goal={id:string; text:string; clue:string; project:Project; done:boolean; action?:'go'|'island'|'launch'|'map'|'return'};
export function goal(id:string,text:string,clue:string,project:Project='porch',done=false,action?:Goal['action']):Goal{
  return {id,text,clue,project,done,action};
}
export const glass=['crystal-palace','cliff-house'];
export const islands=['沧阙岛','亚特兰蒂斯','四津岛','水晶宫岛','悬崖城堡岛'];
export const islandIds=['cangque','atlantis','four-harbors',...glass];
export function place(id:string){
  const r=regions.find(r=>r.id===id);
  return r?name(r):tx(planets.find(p=>p.id===id)?.name??islands[islandIds.indexOf(id)]??'凝露港');
}
export function islandGoals(s:SaveData,id:string){
  const list:Goal[]=[];
  if(id===glass[0]){
    const n=Math.min(2,s.life.records[nocturne]||0);
    list.push(goal('nocturne-'+n,[l('到栈桥右侧找诺拉','Meet Nora on the right pier'),l('去东喷泉找梅','Meet May at the east fountain'),l('找费恩演奏夜曲','Play the nocturne with Finn')][n],
      [l('听说有一盏灯在等你。接灯后去东喷泉。','Take the lantern to the east fountain.'),l('转动三个阀门，听水声变化。','Turn three valves and listen.'),l('沿双泉中轴进大厅，在管风琴旁演奏。','Enter the hall and play by the organ.')][n],'music',night(s)));
  }
  if(glass.includes(id)){
    const base=id===glass[0]?0:3;
    for(const i of [0,1,2,6,7,8].map(i=>i+base)){
      list.push(goal('holiday-start-'+i,label(titles[i]),i<6?l('找到当地居民，按 F 或点互动听听他们的心愿。','Meet a resident. Press F or tap to hear their wish.'):l('挑战当地小游戏，尝试刷新成绩。','Try a local game and improve your record.'),'porch',paid(s.life,i)));
    }
    list.push(goal(id+'-reef',l('栈桥东侧的水下花园','Reef east of the pier'),l('游入深水，按 C 或点下潜，观察鱼群。','Swim out, dive with C or tap, then watch the fish.'),'park'));
  }else for(const v of sites.filter(x=>x.island===id)){
    list.push(goal('whale-site-'+v.id,nameOf(v.id),l('找灯笼，用 F 或互动开始。附近藏着三枚邮票。','Find the lantern. Use F or tap to play. Look for three stamps.'),'porch',!!read(s.life,'paid/'+v.id)));
  }
  return list;
}
export type Marker={key:string;label:string;known?:boolean;ready?:boolean};
export function atlasGoals(s:SaveData,r:Region,goods:Marker[]=[],people:Marker[]=[],work:Marker[]=[]){
  const i=cityKeys.indexOf(r.id),u=keys.indexOf(r.id),c=courseFor(r.id);
  const first=i>=0?say(books[i].steps[0]):u>=0?l(...stories[u].steps[0]):c?l(...c.help):name(r);
  const list=[goal(c?.key??'story',theme(r.id),first,u>=0?'music':'porch',won(s,r.id))];
  if(i===0)list[0].clue=l('进纸鸢铺换骨架、染纸、系尾穗。出门接线轴，放飞后纸鸢会飞回凝露港。','Customise the frame, dye and tails inside the shop. Take the reel outside and fly your kite home.');
  if(i>=0)for(let k=0;k<2;k++)list.push(goal('side-'+k,say(books[i].sides[k][0]),say(books[i].sides[k][1]),'porch',s.worldAtlas?.shadows?.pages[i]?.side[k]===3));
  for(const m of work.slice().sort((a,b)=>Number(!!a.known)-Number(!!b.known)).slice(0,1))
    list.push(goal(m.key,m.label,l('靠近工具按 F 或点互动，参加工作。','Press F or tap a tool to join in.'),'porch',m.known));
  for(const type of [false,true]){
    const g=goods.find(m=>m.ready&&isKeepsake(m.key)===type);
    if(g)list.push(goal(g.key,g.label,l('寻找菱形展台，按 F 或点拾取。','Look for a diamond stand. Press F or tap to collect.'),type?'porch':'market',g.known));
  }
  const person=people.find(m=>!m.known)??people[0];
  if(person)list.push(goal(person.key,person.label,l('走近问号，和访客聊天。','Approach the question mark and talk.'),'porch',person.known));
  const secret=r.points.find(q=>q.kind==='beacon'&&!s.worldAtlas?.lit.includes(r.id+'/'+q.key));
  if(secret)list.push(goal(secret.key,name(secret),l('走近水晶，点亮一条重访捷径。','Approach the crystal to unlock a shortcut.')));
  list.push(goal('master',l('再挑战 · ','Encore · ')+theme(r.id),i>=0?say(books[i].secrets[0]):u>=0?l(...stories[u].secrets[0]):l('尝试刷新自己的时间纪录。','Try to beat your best time.'),'porch',true));
  return list;
}
export function starGoals(s:SaveData,id:string,sites:{id:string;name:string;item?:{id:string}}[]){
  const sun=id==='sun',found=s.life.stars?.[id]?.found??{};
  const list=animals.filter(a=>a.home===id&&sites.some(v=>v.id===a.id)).map((a,i)=>
    goal(a.id,(found[a.id]?l('重访','Revisit '):l('观察','Observe '))+tx(a.name),sun?[
      l('沿草坡找双耳剪影，靠近后按 F 或点观察。','Look for long ears on the grass. Press F or tap to observe.'),
      l('跟着蒲公英浮灵，借低重力跳起，再靠近观察。','Follow the wisp with a low-gravity leap, then observe.'),
      l('找戴芽帽的朋友，再带一份星球样本回港。','Find the little sprout hat, then take a sample home.')][i]:
      l('沿球面光点前进，靠近后按 F 或点观察。','Follow the trail. Press F or tap to observe.'),'sky',!!found[a.id]));
  for(const v of sites)if(v.id.startsWith('ore')&&v.item)list.push(goal(v.id,tx(v.name),l('靠近采集，试着找齐两处。','Collect a sample. Can you find both?'),'sky',!!found[v.item.id]));
  for(const v of sites)if(['fish','farm','arena'].includes(v.id))list.push(goal(v.id,tx(v.name),l('按 F 或点互动，体验当地生活。','Press F or tap to try local life.'),v.id==='farm'?'market':'sky',true));
  return list;
}
export function wind(step:number){
  return [l('跟纸鸢去临水亭','Follow the kite to the pavilion'),l('追上纸鸢，跃过光环','Jump through the glowing ring'),l('二段跳后再按跳跃撑伞','Jump twice, then jump to glide'),l('拾起遗落的铃片','Pick up the lost chime'),l('在亭前亲手挂上风铃','Hang the chime at the pavilion')][step];
}
export function siteGoal(p:Project,j:JourneyState,out:Portfolio){
  const g=gate(j,p,out);
  return goal('site-'+p,(g.build?l('可建设 · ','Build · '):l('拜访 · ','Visit · '))+title(p),l('按追踪路线到现场，按 F 或点互动。','Follow your route. Press F or tap at the site.'),p,!g.build);
}
export function select(goals:Goal[],pin?:string){
  return goals.find(g=>g.id===pin)??goals.find(g=>!g.done)??goals[0];
}
