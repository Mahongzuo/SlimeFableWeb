import {type JourneyState,type Project,projects} from './state';
import {gate,type Portfolio,title,l,desc,order,selected} from './projects';
import {isMuseumHallRestored} from '../life/museum';
import type {SaveData} from '../game/save-codec';
import {HOME_LEVEL_XP} from '../life/unlocks';
import {tx} from '../i18n/locale';
import {BUILD_CATALOG} from '../home/build-catalog';

export type Invitation={nearby?:string;project:Project;key:string;headline:string;label:string;action:boolean};
const offers:Record<Project,[string,string]>={
  park:['建一座伙伴乐园，去找藏在广场的宝物','Build a garden for treasure hunts'],
  market:['把收获摆上风物集市，请街坊尝鲜','Build a market and host a tasting'],
  porch:['建一座远行亭，展出旅行的纪念','Build a pavilion for your discoveries'],
  music:['建海风音乐台，演奏带回来的曲子','Build the sea stage and play your music'],
  sky:['建星光观测台，把星空带回家','Bring the night sky home with an observatory'],
  fair:['三处设施齐了，去广场筹备庆典','Three sites ready! Prepare the festival']
};

export function invitation(j:JourneyState,out:Portfolio,recent?:Project):Invitation|undefined{
  const saved=j.choices['learn/recentSite']?.value as Project;
  const order=new Set([recent,saved,'fair' as const,'park' as const,...projects]);
  for(const p of order){
    if(!p||!projects.includes(p))continue;
    const g=gate(j,p,out);
    if(!g.build)continue;
    const key=p+'/'+g.stage;
    if(j.choices['learn/pass/'+key]?.value)continue;
    const headline=!g.stage?l(...offers[p]):title(p)+(g.stage===1?l('可以扩建了，试试轮换展品',' can expand. Try a rotating showcase'):l('可以升级了，开启全港巡展',' is ready for a grand showcase'));
    return {project:p,key,headline,label:l('带我去','Take me there'),action:false};
  }
  return;
}
export function nextUse(p:Project,j:JourneyState,out:Portfolio){
  const g=gate(j,p,out);
  if(g.build)return g.stage?title(p)+l('可以升级了',' can grow'):l(...offers[p]);
  if(!g.stage&&p!=='fair'){
    const local={
      market:l('收获一块田，带一份作物来办试吃。','Harvest a crop for a tasting.'),
      music:l('去风车公园和冬冬合拍，带回一段鼓点。','Keep the beat with Dong at Windmill Park.'),
      sky:l('钓上一条鱼，记录水面星影。','Catch a fish to record stars on the water.'),
      park:l('领养伙伴、观察野生动物，或在风车公园陪阿筝试风。','Adopt, observe wildlife or check the wind with Zheng at Windmill Park.'),
      porch:l('在风车公园陪阿筝试风，或带一件旅行纪念品回来。','Check the wind with Zheng at Windmill Park or bring back a souvenir.'),
    };
    return local[p];
  }
  if(g.stage===3)return desc(p);
  if(g.ready)return order(p);
  const missing=Math.max(0,g.need-g.count);
  return (p==='fair'?l('还需初建 ','Build ')+missing+l(' 处设施',' more sites'):
    l('再带回 ','Bring back ')+missing+l(' 种不同来源的成果',' more distinct finds'))+' · '+desc(p);
}
export function homeProgress(s:SaveData){
  const home=s.life.home,level=home?.level??1,next=HOME_LEVEL_XP[level+1];
  if(!next)return l('家园已满级 · 换一组展品，邀请大家来参观','Max level · rotate exhibits and invite your neighbours');
  const item=BUILD_CATALOG.find(b=>b.unlockLevel===level+1&&!home?.unlocks.includes(b.id));
  const goal=l('家园 Lv.','Home Lv.')+level+'  ·  '+(home?.xp??0)+' / '+next+' '+l('经验','XP');
  return goal+(item&&!home?.creative?'  ·  '+l('下一级可建 ','Next build: ')+tx(item.name):'');
}
export function programme(j:JourneyState,out:Portfolio){
  const rows:string[]=[];
  for(const p of ['market','music','porch','park','sky'] as const){
    const item=j.levels[p]&&selected(j,out,p);
    if(!item)continue;
    if(p==='music'&&j.choices.program?.value==='dance')rows.push(l('广场共舞','Square dance'));
    else rows.push(title(p)+' · '+item.name);
  }
  return rows;
}
export function newTile(s:SaveData,added:boolean){
  return added&&s.souvenirs.length===5&&!s.life.home?.creative&&!isMuseumHallRestored(s.life,'history')?
    l('已解锁敦煌藻井砖 · 去建造里试铺','Dunhuang tile unlocked · try it in Build'):'';
}
export function brickHint(s:SaveData){
  if(s.life.home?.creative||isMuseumHallRestored(s.life,'history')||s.souvenirs.length>=5)return '';
  const left=5-s.souvenirs.length;
  return l('再收藏 ','Collect ')+left+l(' 件历史纪念品，解锁敦煌藻井砖。进关后用 F1 查看可选收集。',' more historical keepsake(s) to unlock the Dunhuang tile. Check F1 for optional finds.');
}
export function fishLesson(bar:boolean,escaped=false){
  const tip=bar?l('按住 F、空格或屏幕，抬高浮漂旁的绿条罩住鱼。松手让绿条下落。','Hold F, Space or touch to lift the green bar over the fish. Release to let it fall.'):
    l('看浮漂上方的张力提示，按住或松开 F，外圈满就能钓上鱼。','Follow the tension cues above the float. Hold or release F until the ring fills.');
  return (escaped?l('重新抛竿，等浮漂下沉再提竿。','Cast again and strike when the float dips. '):'')+tip;
}
