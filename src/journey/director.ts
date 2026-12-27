import {notePerformance} from '../harvest/market';
import {JourneyFeedback} from './feedback';
import {invitation,type Invitation} from './recommend';
import type {Outing} from '../game/outing';
import {celebrate} from '../audio/fairy';
import {type Save} from '../game/save';
import type {SlimeCharacter} from '../slime/character';
import type {Vec} from '../slime/types';
import type {WorldAtlas} from '../world-atlas/travel/atlas';
import type {StarTravel} from '../star/travel';
import type {HistoryMap,MapMarker} from '../home/people/map';
import type {GameUI} from '../ui/game-ui';
import type {Interactable} from '../zones/types';
import {fixedMarkers,mapRegion} from '../home/people/locations';
import {regions, name} from '../world-atlas/core/catalog';
import {cityKeys} from '../world-atlas/china/progress';
import {keys} from '../world-atlas/ninth/progress';
import {courseFor} from '../world-atlas/core/classic';
import {planets} from '../star/catalog';
import {onLocale,tx} from '../i18n/locale';
import {getDailyHistoryBlessing} from '../life/daily-history-link';
import {beijingDay} from '../life/clock';
import {zoneAt} from '../world/map';
import {chime} from '../whale-post/runtime';
import {choose,mark,projects,readJourney,type Project} from './state';
import {l,title,gate,selected,build,finishEvent,discovery,night,won,theme,surveyed,type Portfolio} from './projects';
import {place,select,siteGoal,goal,islandGoals,atlasGoals,starGoals,islandIds,wind,type Goal} from './guide';
import {WorldReactions} from './world';
import {pads,path,caches,reach,bend,windTarget} from './places';
import {JourneyEvents} from './events';
import {JourneyJournal,help} from './journal';

import {OnboardingDirector} from './onboarding';
import {activities} from './activity';
import {CROPS} from '../life/catalog';
import {phase} from '../life/farming';
import {addHomeXp} from '../life/unlocks';
import {changeShells} from '../life/shell-wallet';
import {grantBuff} from '../life/cooking';
import {addItem, ensureHome} from '../life/state';
import {clearSites} from './places';
import {inland} from '../world/map';
import {BUILD_ITEMS} from '../home/build-catalog';

export type Host={
  session:()=>{state:string;sport?:string;playing:boolean;mode:string;canDive:boolean;seaSurface:boolean;flight?:string;fish?:string;building:boolean;buildGuide?:HTMLElement;reading:boolean;pet:boolean;ally:boolean;manual:boolean};
  help:()=>void;
  focused:()=>boolean;driving:()=>boolean;racing:()=>boolean;native:()=>boolean;summoned:()=>boolean;adopt:()=>void;pets:()=>void;react:()=>void;build:()=>void;

  scene:any;save:Save;s:SlimeCharacter;ui:GameUI;atlas:WorldAtlas;stars:StarTravel;map:HistoryMap;
  open:()=>void;close:()=>void;available:()=>boolean;busy:()=>boolean;
  visit:(id:string)=>void;markers:()=>MapMarker[];daily:()=>Goal[];sites:()=>Interactable[];
  weather:()=>string;lead:(v?:Vec)=>void;
};
const dist=(p:Vec,q:Vec)=>Math.hypot(q[0]-p[0],q[2]-p[2]);
const arrows='↑↗→↘↓↙←↖';
const bearing=(p:Vec,q:Vec,yaw:number)=>arrows[(Math.round((Math.atan2(q[0]-p[0],p[2]-q[2])+yaw)*4/Math.PI)+16)%8]+' '+Math.round(dist(p,q))+' m';
const isStar=(id:string)=>planets.some(p=>p.id===id);
const isAtlas=(id:string)=>id.startsWith('world-slices/');
const isHome=(id:string)=>id==='home'||id==='sea';
export class JourneyDirector{
  get s(){return this.h.save.data}
  get j(){return this.s.journey??=readJourney()}
  out:Portfolio;
  region='home';
  goals:Goal[]=[];
  current?:Goal;
  journal=new JourneyJournal(this);
  private events=new JourneyEvents();
  private world:WorldReactions;
  private note:HTMLElement;
  private line:HTMLElement;
  private dirty=true;
  private key='';
  private timer=0;
  private elapsed=0;
  private zone='';
  private aim?:Vec;
  private auto='';
  private stamp='';
  private since=0;
  private regionTip=0;
  private closest=Infinity;
  private hunt?:Project;
  private cache=0;
  private before='';
  private prevGround=true;
  private failed=0;
  private blip=0;
  private next=0;
  readonly intro:OnboardingDirector;
  readonly feedback:JourneyFeedback;
  private offered?:Invitation;
  private nearby?:Invitation;
  private afterArrival=0;
  private quietUntil=0;
  returning(o:Outing){
    this.feedback.arriving(o,this.s);
    if(o.first)this.feedback.discover(this.j,'porch');
    this.quietUntil=performance.now()+4200;
    if(o.first||o.souvenir)this.h.react();
  }
  restoreOffers(){this.quietUntil=0;this.commit()}
  get canRecommend(){
    return this.region==='home'&&!this.hidden&&!this.pin&&!this.hunt&&!this.world.performing&&
      !this.h.map.trackedId&&(!this.h.focused()||this.offered?.action)&&this.h.available()&&!this.h.busy()&&performance.now()>this.quietUntil;
  }
  get offer(){
    if(!this.canRecommend)return;
    if(this.offered?.action&&this.afterArrival<performance.now())this.offered=undefined;
    const next=this.offered??invitation(this.j,this.out,this.feedback.recent);
    if(next)return next;
    if(!this.intro.current&&this.nearby&&!this.j.choices['learn/pass/'+this.nearby.key]?.value)return this.nearby;
  }
  acceptOffer(key:string){
    const item=this.offer;
    if(!item||item.key!==key)return;
    if(item.nearby){
      const goal=this.goals.find(g=>g.id===item.nearby&&!g.done);
      if(goal&&this.localMarkers().some(m=>m.id===goal.id))this.follow(goal);
      else this.refresh();
      return;
    }
    if(!item.action&&!gate(this.j,item.project,discovery(this.s,this.j)).build){this.refresh();return}
    this.offered=undefined;
    this.intro.pause();
    if(item.action&&this.at(item.project))this.perform(item.project);
    else this.findSite(item.project);
  }
  deferOffer(key:string){
    const item=this.offer;
    if(!item||item.key!==key)return;
    if(!item.action)choose(this.j,'learn/pass/'+item.key,'1');
    this.offered=undefined;this.quietUntil=performance.now()+90000;
    this.commit();
  }
  get hunting(){return !!this.hunt}
  get pinId(){return this.pin}
  practice(basic:boolean,el:number,id:number,air:boolean,step:number){this.intro.practice(basic,el,id,air,step)}
  action(id:string){this.intro.action(id)}
  switched(id:number){this.intro.switched(id)}
  onMainland(){return !this.star.active&&!this.atlas.active&&mapRegion(this.actor)==='home'}
  inPark(){return this.zone==='park'}
  farmSites(plots:Interactable[],sites:Interactable[]){
    const life=this.s.life,now=Date.now(),pinned=this.j.choices['pin/home']?.value;
    const shop=sites.find(m=>m.id==='farm-seeds');
    const empty=life.records['gift-seeds']&&!Object.keys(CROPS).some(k=>life.bag[k]>0);
    let best:Interactable|undefined,score=Infinity;
    for(const plot of plots){
      if(!plot.id.startsWith('farm-'))continue;
      if(plot.id===pinned)return [plot];
      const state=life.plots[plot.id];
      const cost=dist(this.actor,plot.position)+(state&&phase(state,now)==='ripe'?-18:0);
      if(cost<score){best=plot;score=cost}
    }
    if(shop&&(pinned===shop.id||empty&&best&&!life.plots[best.id]))return [shop];
    return best?[best]:[];
  }
  localMarkers(){
    return [...this.h.markers(),...fixedMarkers,{id:'practice',label:l('练习场','Training'),position:[10.2,inland(10.2,48),48] as Vec,kind:'activity' as const,island:'home' as const}];
  }
  startBuild(id:string){choose(this.j,'design',id);this.h.save.write();this.h.close();this.h.build()}
  pets(){this.h.close();this.h.pets()}
  startWind(){this.follow(goal('wind',wind(this.j.steps),''))}
  private visibleProject(p:Project){
    return !!this.j.levels[p]||!this.hidden&&this.j.choices['pin/home']?.value==='site-'+p&&gate(this.j,p,this.out).build;
  }
  private locateSites(){
    const home=this.s.life.home;
    clearSites((x,z)=>!!home?.placed.some(p=>{
      const def=BUILD_ITEMS[p.itemId];
      const r=def?Math.hypot(p.width??def.width,p.depth??def.depth)*p.scale*.5:2;
      return Math.hypot(p.x-x,p.z-z)<r+1.45;
    })||!!home?.voxels?.some(v=>Math.hypot(v.x-x,v.z-z)<2));
  }
  constructor(private h:Host){
    const fresh=!this.s.journey;
    this.out=discovery(this.s,this.j);
    this.feedback=new JourneyFeedback(this.s,h.ui);
    h.save.onLocalChange=(data,reset)=>this.feedback.saved(data,reset);
    if(fresh){
      for(const r of regions)if(won(this.s,r.id)||this.s.worldAtlas?.recent.includes(r.id))mark(this.j,'visit/'+r.id);
      for(const p of planets)if(this.s.starTravel?.visits[p.id]||this.s.life.stars?.[p.id])mark(this.j,'visit/'+p.id);
      for(const id of islandIds)if(islandGoals(this.s,id).some(g=>g.done))mark(this.j,'visit/'+id);
    }
    if(fresh&&(this.out.porch.length||this.out.sky.length||this.s.visited.length||this.s.worldAtlas?.seen.length||this.s.life.home?.placed?.length))
      choose(this.j,'skip','1');
    this.locateSites();
    if(mark(this.j,'free-start')&&this.pin==='wind'&&!this.j.steps)choose(this.j,'pin/home','');
    this.world=new WorldReactions(h.scene);
    this.intro=new OnboardingDirector(this,h,fresh);
    this.note=h.ui.root.querySelector('.objective')!;
    this.note.classList.add('jr-objective');
    this.note.setAttribute('role','button');this.note.tabIndex=0;
    this.line=document.createElement('span');this.line.className='jr-line';this.line.dataset.i18nSkip='';
    this.note.append(this.line);
    this.note.onclick=()=>{if(h.available()){this.open()}};
    this.note.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();this.note.click()}};
    help();onLocale(()=>{help();this.dirty=true});
  }
  private get wind(){return this.region==='home'&&this.j.steps<5&&this.pin==='wind'&&!this.hidden}
  private get guiding(){return this.wind&&this.current?.id==='wind'&&!this.hidden&&(!this.tracked||this.tracked===this.auto)}
  private get pin(){return this.j.choices['pin/'+this.region]?.value}
  private get hidden(){return this.j.choices.hide?.value==='1'}
  private get actor(){return this.h.s.position}
  private get star(){return this.h.stars}
  private get atlas(){return this.h.atlas}
  private get tracked(){
    return this.star.active?this.star.atlasUI.tracked:this.atlas.active?this.atlas.tracked:this.h.map.trackedId;
  }
  private get target(){return this.h.markers().find(m=>m.id===this.current?.id)??fixedMarkers.find(m=>m.id===this.current?.id)}
  private tell(text:string){this.h.ui.toast(text,3400)}
  private regionId(){
    if(this.star.active)return this.star.walker?.ground.p.id??'';
    if(this.atlas.active)return this.atlas.region?.id??'';
    return mapRegion(this.actor);
  }
  commit(){
    this.h.save.write();this.dirty=true;this.refresh();
  }
  open(p?:Project){
    this.refresh();this.journal.open(p);this.h.open();
  }
  at(p:Project){return this.region==='home'&&dist(this.actor,pads[p])<2.15&&Math.abs(this.actor[1])<2.2}
  construct(p:Project){
    if(!this.at(p))return;
    const j=this.j;
    if(p==='porch'&&j.steps===4&&j.levels.porch){this.hang();return}
    if(!build(j,p,this.out))return;
    addHomeXp(this.s.life, 60);
    this.unpin(false);this.commit();celebrate('build');
    this.h.react();
    this.offered={project:p,key:'visit/'+p,headline:title(p)+' · '+this.activity(p),label:l('一起去','Join in'),action:true};
    this.afterArrival=performance.now()+40000;
    this.quietUntil=performance.now()+2400;
    this.world.perform(p,j,this.out);
    this.h.lead([pads[p][0]+.81,0,pads[p][2]-.43]);this.blip=7;
    this.h.close();
    this.tell(p==='porch'&&j.steps===5?l('铃声响了！花园港的诺拉邀你去听夜曲。','The chime rings! Meet Nora at Garden Pier.'):title(p)+l('建好了！来选一件展品吧。',' is ready! Pick a display.'));
  }
  private hang(){
    this.j.steps=5;choose(this.j,'show/porch','chime');this.unpin(false);this.commit();this.h.close();chime(3);
  }
  activity(p:Project){
    switch(p){
      case 'porch':return won(this.s,cityKeys[0])?l('追风寻宝','Kite hunt'):l('邀请街坊','Invite neighbours');
      case 'market':return l('招待试吃','Host a tasting');
      case 'park':return l('伙伴寻宝','Treasure hunt');
      case 'music':return l('邀请大家合奏','Conduct');
      case 'sky':return l('放映星空','Project sky');
      case 'fair':return this.out.fair.length<5?l('庆典彩排','Rehearse'):l('庆典开幕','Open festival');
    }
  }
  perform(p:Project){
    if(!this.at(p)||!this.j.levels[p])return;
    this.offered=undefined;this.quietUntil=performance.now()+6500;
    this.h.close();
    this.stopHunt();
    if(p==='park'||p==='porch'&&won(this.s,cityKeys[0])){
      this.unpin(false);this.blip=0;this.hunt=p;this.cache=0;this.h.lead(caches[0]);this.dirty=true;this.cancelAuto();
      this.tell(l('跟着伙伴找金光，靠近后按 F 或点寻找。','Follow your friend to the glow. Press F or tap Search.'));return;
    }
    this.finish(p);
  }
  tour(p:Project){
    if(!this.at(p)||(this.j.levels[p]??0)<2)return;
    this.stopHunt();this.h.close();
    this.world.tour(p,this.j,this.out,this.s.worldAtlas?.shadows?.pages[0]?.kite??0);
    this.blip=this.j.levels[p]===3?24:12;this.h.lead([pads[p][0]-.89,0,pads[p][2]+.16]);
    this.tell(title(p)+l(' · 巡展开始，结束后恢复原来的陈列。',' · Showcase started. The original display returns afterwards.'));
  }
  private finish(p:Project){
    const first=finishEvent(this.s,this.j,p,this.out);
    this.world.perform(p,this.j,this.out);
    this.h.lead([pads[p][0]-.89,0,pads[p][2]+.16]);this.blip=9;
    const now=Date.now();
    const dayKey=beijingDay(now);
    const life=this.s.life;
    const rehearsal=p==='fair'&&this.out.fair.length<5;
    if(!rehearsal)notePerformance(life,p,dayKey);
    const perkKey='project-perk-'+p+'-'+dayKey;
    let perkNote='';
    if(!rehearsal&&!life.records[perkKey]){
      life.records[perkKey]=1;
      if(p==='market'){
        life.records['project-market-blessing']=now+24*3600_000;
        changeShells(life,15,'earn','other');addItem(life,'seed-lotus',1);
        perkNote=l(' · 集市开市 +15🐚 & 青莲种子！',' · Market boost +15🐚 & Lotus seed!');
      }else if(p==='music'){
        life.records['project-music-blessing']=now+20*60_000;
        grantBuff(life,'fishing_bar','🎵 乐韵幸运',20*60_000,'project-music',now);
        perkNote=l(' · 获 20 分钟全岛「乐韵幸运」(垂钓绿条+宝箱率↑)！',' · +20m Music Luck (Fishing bar & chest rate up)!');
      }else if(p==='sky'){
        life.records['project-sky-blessing']=now+20*60_000;
        grantBuff(life,'rare_encounter','🔭 星象指引',20*60_000,'project-sky',now);
        perkNote=l(' · 获 20 分钟「星象指引」(稀兽遭遇率大幅提升)！',' · +20m Starlight Guidance (Rare Encounter up)!');
      }else if(p==='park'){
        grantBuff(life,'glide_lift','🎡 风车欢游',15*60_000,'project-park',now);
        grantBuff(life,'move_speed','🎡 轻风步履',15*60_000,'project-park',now);
        changeShells(life,10,'earn','other');
        perkNote=l(' · 获 15 分钟滑翔与移速祝福 +10🐚！',' · +15m Glide & Speed buff +10🐚!');
      }else if(p==='porch'){
        grantBuff(life,'harvest_luck','🏡 临水好客',15*60_000,'project-porch',now);
        const pal=ensureHome(life).ranch?.animals.find(a=>a.following);
        if(pal){pal.affection=Math.min(500,pal.affection+15);pal.mood=100;}
        perkNote=l(' · 获 15 分钟丰收祝福',' · Harvest Luck for 15m');
      }else if(p==='fair'){
        life.records['project-fair-blessing']=now+24*3600_000;
        changeShells(life,20,'earn','other');
        perkNote=l(' · 庆典开启！24h 港务委托赏金 +30%，额外 +20🐚！',' · Festival active! +30% Harbor Request payouts for 24h +20🐚!');
      }
    }
    const v=selected(this.j,this.out,p)?.name??'';
    if(rehearsal){
      this.tell(l('彩排结束。建好五处设施后，回来选择节目并开幕。','Rehearsal complete. Build five sites, then return to choose a programme and open the festival.'));
      this.commit();return;
    }
    if(p==='fair')this.h.react();
    this.tell((first?l('委托完成 · ','Invitation fulfilled · ')+title(p):
      [l('街坊们围着展品听你讲远行的故事。','Neighbours gather to hear your stories.'),l('小客人说，明天还想尝一口！','A guest wants another taste tomorrow!'),l('找到宝物了！','Treasure found!'),l('风把歌声送到了远处。','Your song travels on the breeze.'),l('小朋友指着天上的星星。','A child points up at the stars.'),l('全港同乐！','The port celebrates!')][projects.indexOf(p)]+' '+v)+perkNote);
    this.commit();
  }
  private stopHunt(){this.hunt=undefined;this.h.lead();this.dirty=true}
  spots():Interactable[]{
    if(!this.onMainland())return [];
    const spot=(id:string,position:Vec,text:string,act:()=>void,radius=1.85):Interactable=>({id,position,radius,prompt:()=>({title:text,sub:l('F · 互动','F · Interact')}),act});
    const list:Interactable[]=projects.filter(p=>this.visibleProject(p)&&!(this.wind&&p==='porch')).map(p=>spot('site-'+p,pads[p],title(p),()=>this.open(p),reach(p)));
    list.unshift(...this.intro.spots());
    if(this.wind&&(!this.pin||this.pin==='wind')){
      const n=this.j.steps;
      if(n===0)list.unshift(spot('wind',pads.porch,l('风从哪里来 · 追纸鸢','Where the wind starts · Follow'),()=>this.advance()));
      if(n===3)list.unshift(spot('wind',path[3],l('拾起铃片','Take chime'),()=>this.advance()));
      if(n===4)list.unshift(spot('wind',pads.porch,l('挂上风铃','Hang chime'),()=>this.j.levels.porch?this.hang():this.open('porch')));
    }
    if(this.guiding&&(this.j.steps===1||this.j.steps===2)&&dist(this.actor,path[this.j.steps])<1.7)return [];
    if(this.hunt)list.unshift(spot('treasure',caches[this.cache],l('寻找宝物','Search')+' '+(this.cache+1)+'/3',()=>{
      if(!this.hunt)return;
      if(++this.cache<3){this.h.lead(caches[this.cache]);chime(this.cache);this.dirty=true;return}
      const p=this.hunt;this.stopHunt();this.finish(p);
    },1.4));
    return list;
  }
  markers():MapMarker[]{
    const pins=projects.filter(p=>this.visibleProject(p)).map((p):MapMarker=>({id:'site-'+p,kind:'activity',island:'home',label:title(p),position:pads[p],radius:1.7}));
    if(this.j.steps<5&&this.pin==='wind'&&!this.hidden)pins.push({id:'wind',kind:'activity',island:'home',label:wind(this.j.steps),position:path[this.j.steps],radius:1.7});
    if(this.pin==='practice')pins.push({id:'practice',kind:'activity',island:'home',position:[10.2,inland(10.2,48),48],label:l('练习场','Training')});
    return [...pins,...this.intro.markerList];
  }
  private advance(){
    if(!this.wind)return;
    this.failed=0;this.since=0;
    this.j.steps++;chime(this.j.steps);this.cancelAuto();this.commit();
  }
  destination(id:string):Goal|undefined{
    if(id==='home')return goal('home',l('回到凝露港','Return to port'),l('查看新成果，亲手建设。','See your finds and build.'),'porch',false,'return');
    if(islandIds.includes(id)){
      const g=select(islandGoals(this.s,id));
      return goal(id,place(id),g.text+' · '+title(g.project),g.project,false,'island');
    }
    if(isAtlas(id)&&regions.some(r=>r.id===id))return goal(id,place(id)+' · '+theme(id),won(this.s,id)?l('再来挑战或寻找风物','Replay or seek specialties'):l('前往主锚，体验地区故事','Visit the main anchor for a story'),keys.includes(id)?'music':'porch',won(this.s,id),'go');
    if(isStar(id))return goal(id,place(id),l('观测居民，采集样本','Observe residents and gather samples')+' · '+surveyed(this.s,id).animals+'/3','sky',false,'launch');
  }
  invitations(p?:Project):Goal[]{
    const s=this.s;
    const rota=[...regions].filter(r=>!won(s,r.id));
    const day=beijingDay(),salt=[...day+this.h.weather()].reduce((n,k)=>n+k.charCodeAt(0),0);
    const ids={
      porch:[won(s,cityKeys[0])?'cangque':cityKeys[0],cityKeys[0],'cangque','cliff-house'],
      music:['crystal-palace',keys.find(k=>!won(s,k))??keys[0]],
      sky:['sun',planets.find(v=>v.id!=='sun'&&!surveyed(s,v.id).animals)?.id??'jade'],
      market:cityKeys.slice(0,6), park:['cliff-house','sun'],fair:['crystal-palace',cityKeys[0],'sun']
    };
    const dest=p?ids[p]:[night(s)?ids.music[1]:'crystal-palace',...ids.porch,...ids.sky,rota[salt%rota.length]?.id];
    const list=[...new Set(dest)].filter(k=>k!==this.region).map(k=>this.destination(k)).filter((g):g is Goal=>!!g);
    if(!p){
      const theme=getDailyHistoryBlessing(day.replaceAll('-','').slice(-4)).theme;
      const pick=theme==='cosmos'?ids.sky.find(id=>surveyed(s,id).animals<3):theme==='nature'?islandIds.find(id=>!this.j.marks.includes('visit/'+id)):rota[salt%rota.length]?.id;
      const dayGoal=pick&&pick!==this.region?this.destination(pick):undefined;
      if(dayGoal){
        const at=list.findIndex(q=>q.id===dayGoal.id);
        if(at>=0)list.splice(at,1);
        dayGoal.clue=l('今日灵感 · ','Today · ')+dayGoal.clue;
        list.push(dayGoal);
      }
    }
    if(p==='market')for(const g of list)g.clue=l('去菱形展台带回当地美食。','Collect food from a diamond stand.');
    if(p!=='market')for(const item of list){
      if(item.id==='cangque'&&won(s,cityKeys[0]))item.clue=l('万鸢原在等你的燕子。完成放飞后回亭追风寻宝。','Fly again at Kite Field. Then return to the pavilion for a hunt.');
      if(item.id===cityKeys[0]&&!item.done)item.clue=l('在铺里换骨架、染纸和尾穗。放飞后，纸鸢会飞回港口。','Pick a frame, dye and tails in the shop. Release the kite to see it fly home.');
      if(keys.includes(item.id)&&night(s))item.clue=l('为夜曲录下新的音轨，再回音乐台合奏。','Record a new track for the nocturne and play together back home.');
      if(isStar(item.id)&&item.id!=='sun'&&surveyed(s,'sun').animals===3)item.clue=l('寻找新的星球邻居，回观测台放映两片天空。','Find a new neighbour for your planetarium and screen both skies.');
    }
    if(!p&&isHome(this.region))list.push(...this.h.daily().slice(0,2));
    return list;
  }
  private homeGoals(){
    const a:Goal[]=[],j=this.j;
    if(this.hunt)a.push(goal('treasure',l('跟随伙伴寻找金光','Follow the glow')+' '+(this.cache+1)+'/3',l('靠近后点寻找或按 F。','Tap Search or press F.'),this.hunt));
    if(this.wind)a.push(goal('wind',wind(j.steps),[l('临水亭的风铃少了一片。到亭前互动。','A chime is missing. Interact at the pavilion.'),l('靠近光环按空格或跳跃。','Press Space or Jump near the ring.'),l('连跳两次，再按一次跳跃。落地可重试。','Double jump, then jump again to glide. Retry after landing.'),l('走到光点，按 F 或点拾取。','Press F or tap at the glow.'),l('按 F 或互动，亲手修复远行亭。','Press F or tap to restore the pavilion.')][j.steps]));
    const local=activities(this.s,j,this.localMarkers(),this.actor,this.h.s.yaw);
    const tip=local.find((v,index)=>!v.g.done&&v.key!=='gate'&&v.distance>3&&v.distance<22&&
      !j.choices['learn/pass/near/'+v.key]?.value&&local.findIndex(first=>first.key===v.key)===index);
    this.nearby=tip?{nearby:tip.g.id,key:'near/'+tip.key,project:tip.g.project,
      headline:l('附近 · ','Nearby · ')+tip.g.text,label:l('带我去','Take me there'),action:false}:undefined;
    const used=new Set<string>();
    for(const v of local){
      if(v.key==='gate'||used.has(v.key)&&v.g.id!==this.pin)continue;
      used.add(v.key);a.push(v.g);
    }
    if(this.zone==='forest'&&!used.has('orchard'))a.push(goal('forest-treehouse',l('树屋观景','Treehouse lookout'),l('沿树屋木梯爬上平台。','Climb the treehouse ladder.'),'park'));
    a.push(...projects.filter(p=>this.visibleProject(p)).map(p=>siteGoal(p,j,this.out)),...this.h.daily());
    if(!a.length)a.push(this.destination('crystal-palace')!);
    return a;
  }
  private refresh(){
    const h=this.h,j=this.j,r=this.region,s=this.s;
    document.body.toggleAttribute('data-journey-quiet',!!j.choices['learn/quiet']?.value);
    const next=discovery(s,j);
    const recent=projects.find(p=>p!=='fair'&&next[p].length>this.out[p].length);
    if(recent)this.feedback.discover(j,recent);
    this.events.update(r,this.out,next);
    this.out=next;
    if(r==='home')this.locateSites();
    if(r==='home')this.world.refresh(j,this.out,s.worldAtlas?.shadows?.pages[0]?.kite??0);
    let g:Goal[];
    if(isAtlas(r)&&this.atlas.region){
      const a=this.atlas.local;
      g=atlasGoals(s,this.atlas.region,a?.goods.markers(),a?.residents.markers(),a?.workshops.markers());
    }else if(isStar(r))g=starGoals(s,r,this.star.field?.sites??[]);
    else if(r==='sea')g=[this.destination('home')!];
    else if(r!=='home')g=islandGoals(s,r);
    else g=this.homeGoals();
    if(!isHome(r)){
      const back=this.destination('home')!,gift=this.events.latest(this.out);
      if(gift){
        back.project=gift.site;
        back.clue=gift.name+'  →  '+title(gift.site);
      }
      const survey=surveyed(s,r);
      const ready=isStar(r)?survey.animals>=3&&survey.sample:!!g[0]?.done;
      if(isStar(r)&&ready){
        back.project='sky';back.clue=place(r)+l(' · 生态记录 → ',' · Habitat log → ')+title('sky');
      }
      if(gift&&ready)g.unshift(back);
      else g.push(back);
    }
    this.goals=g;
    const prev=this.current;
    this.current=select(g,this.pin);
    if(this.pin&&(!g.some(v=>v.id===this.pin)||prev?.id===this.pin&&!prev.done&&this.current?.done)){
      choose(j,'pin/'+r,'');this.current=select(g);this.cancelAuto();h.save.write();
    }
    this.aim=undefined;
    if((r!=='home'||this.pin||this.hunt)&&!this.current?.action&&!isStar(r)&&!isAtlas(r))this.aim=this.current?.id==='treasure'?caches[this.cache]:this.target?.position;
    this.dirty=false;
    if(this.current?.id!==prev?.id||this.before!==r){
      this.since=0;this.closest=Infinity;this.regionTip=5;
      if(r!=='home'&&!this.hidden&&prev&&!prev.done&&this.before===r&&g.find(v=>v.id===prev.id)?.done)this.tell(l('新成果可带回 · ','New discovery for ')+title(prev.project));
    }
    this.before=r;
  }
  verb(g:Goal){return g.action==='return'?l('回港','Return'):g.action==='launch'?l('星图','Chart'):g.action?l('前往','Visit'):l('追踪','Track')}
  findSite(p:Project){
    if(this.region!=='home'){
      this.back();choose(this.j,'pin/home','site-'+p);this.h.save.write();this.h.map.track('site-'+p);return;
    }
    this.follow(siteGoal(p,this.j,this.out));
  }
  private back(){
    this.h.close();
    if(this.star.active)this.star.home();
    if(this.atlas.active)this.atlas.home();
    this.h.visit('home');
  }
  follow(g:Goal){
    if(this.intro.current&&g.id!=='wind'&&!g.id.startsWith('site-')&&g.id!=='treasure'&&!g.action)this.intro.pause();
    this.h.close();
    if(g.id==='treasure')return;
    this.stopHunt();this.cancelAuto();
    choose(this.j,'hide','');
    if(g.action){
      if(this.wind&&this.j.steps===0)choose(this.j,'skip','1');
      this.h.save.write();
      if(g.action==='return'){this.back();return}
      if(this.star.active&&g.action!=='launch')this.star.home();
      if(this.atlas.active&&g.action!=='go')this.atlas.home();
      if(g.action==='go'){
        const district=regions.find(v=>v.id===g.id);
        if(district)void this.atlas.go(district,district.points[0]);
      }
      if(g.action==='island')this.h.visit(g.id);
      if(g.action==='launch')this.star.atlasUI.open(g.id);
      return;
    }
    if(g.id==='wind')choose(this.j,'skip','');
    choose(this.j,'pin/'+this.region,g.id);
    this.commit();this.route(g);
  }
  private route(g:Goal){
    const a=this.atlas,id=g.id;
    if(this.star.active)this.star.atlasUI.tracked=id;
    else if(a.active){
      const c=a.local?.shadows;
      if(c&&(id==='story'||id==='master'||id.startsWith('side-'))){
        a.tracked='';c.focus=id.startsWith('side-')?Number(id.slice(-1)):-1;
      }else a.tracked=this.region+'/'+(id==='master'?(courseFor(this.region)?.key??'local-nine-0'):id==='story'?'local-nine-0':id);
    }else this.h.map.track(id);
    this.auto=this.tracked;
  }
  cancelAuto(){
    if(this.auto&&this.tracked===this.auto){
      if(this.star.active)this.star.atlasUI.tracked='';
      else if(this.atlas.active)this.atlas.tracked='';
      else this.h.map.cancel();
    }
    this.auto='';
  }
  unpin(save=true){
    choose(this.j,'pin/'+this.region,'');this.cancelAuto();this.stopHunt();
    if(save)this.commit();
  }
  private paint(dt:number){
    const {current:g,h}=this,tracked=this.tracked;
    const free=h.available()&&!h.busy();
    const manual=!!tracked&&tracked!==this.auto;
    const passive=this.region==='home'&&!this.pin&&!this.hunt&&!this.world.performing;

    const regional=this.region!=='home'&&!this.pin;
    const show=!!g&&free&&!this.hidden&&!manual&&!passive&&(!this.intro.guiding||this.hunting)&&(!regional||this.regionTip>0);
    if(show&&regional)this.regionTip-=dt;
    this.note.classList.toggle('jr-muted',!h.busy()&&!show);
    this.note.toggleAttribute('data-guide',show);
    if(!show)return;
    const performing=this.world.performing;
    if(performing&&!this.pin&&!this.hunt&&this.at(performing)){
      const summary=title(performing)+'  ›\n'+(this.world.liveDisplay??selected(this.j,this.out,performing)?.name??this.activity(performing));
      if(this.line.textContent!==summary)this.line.textContent=summary;
      return;
    }
    const a=this.atlas.local;
    let extra='';
    if(isHome(this.region)||islandIds.includes(this.region)){
      if(this.aim){
        if(this.guiding)this.aim=windTarget(this.j.steps,this.actor);
        const d=dist(this.actor,this.aim);
        if(d<this.closest-1){this.closest=d;this.since=0}
        extra=bearing(this.actor,this.aim,h.s.yaw);
        if(this.aim===bend)extra=l('绕过蓝花坛 ','Skirt the flower bed ')+extra;
      }
    }else if(this.atlas.active){
      if(g.id==='story'||g.id==='master'||g.id.startsWith('side-'))extra=a?.shadows?.hint()??a?.ninth?.hint()??'';
      else if(g.id===courseFor(this.region)?.key)extra=a?.classic?.hint()??'';
    }else if(this.star.active&&this.star.walker){
      const v=this.star.field?.sites.find(v=>v.id===g.id),w=this.star.walker;
      if(v){
        const n=w.n.clone().fromArray(v.n),distance=Math.round(w.n.angleTo(n)*w.ground.r);
        n.applyQuaternion(w.q.clone().invert());
        const angle=Math.atan2(n.x,-n.z)+this.star.yaw;
        extra=arrows[(Math.round(angle*4/Math.PI)+16)%8]+' '+distance+' m';
        if(distance<this.closest-1){this.closest=distance;this.since=0}
      }
    }
    this.since+=dt;
    const hint=this.since>55||this.failed>=3?l('F1 帮助 · B 换目标','F1 help · B change'):this.since>24||this.failed>=2?g.clue:'';
    const tip=hint?[extra,hint].filter(Boolean).join(' · '):extra||g.clue;
    const text=g.text+'  ›\n'+tip;
    if(this.line.textContent!==text)this.line.textContent=text;
    this.note.title=g.clue+' · '+title(g.project);

  }
  frame(t:number,dt:number){
    const h=this.h,s=h.s,r=this.regionId();
    if(!r||this.atlas.loading||this.star.active&&this.star.phase!=='walk'){this.world.hide();return}
    const home=r==='home';
    if(this.blip>0&&(this.blip-=dt)<=0&&!this.hunt)this.h.lead();
    if(this.region!==r){

      if(this.auto&&this.h.map.trackedId===this.auto)this.h.map.cancel();
      this.auto='';this.stopHunt();this.region=r;this.dirty=true;this.failed=0;this.stamp='';
    }
    if(home){
      const pet=!!this.s.life.home?.ranch?.animals.some(a=>a.following);
      this.world.frame(t,h.available()?dt:0,s.position,this.j,this.guiding,pet,this.hunt?caches[this.cache]:this.intro.guideTarget);
      if(this.guiding&&!this.prevGround&&s.grounded&&[1,2].includes(this.j.steps))this.failed++;
      this.prevGround=s.grounded;
      if(this.hunt){
        // The garden is outside the plaza. Allow the approach to the first glow as well.
        const start=pads[this.hunt],end=caches[this.cache];
        const x=end[0]-start[0],z=end[2]-start[2];
        const u=Math.max(0,Math.min(1,((s.position[0]-start[0])*x+(s.position[2]-start[2])*z)/(x*x+z*z||1)));
        const inApproach=!this.cache&&Math.hypot(s.position[0]-start[0]-u*x,s.position[2]-start[2]-u*z)<14;
        if(!inApproach&&Math.hypot(s.position[0]-8,s.position[2]-17)>24)this.stopHunt();
      }
      if(this.guiding&&h.available()&&!s.grounded){
        const n=this.j.steps;
        if((n===1||n===2&&s.umbrellaOpen)&&dist(s.position,path[n])<1.75&&s.position[1]>.28)this.advance();
      }
    }else this.world.hide();
    this.timer-=dt;this.elapsed+=dt;
    if(!this.dirty&&this.timer>0)return;
    this.timer=.26;
    this.feedback.flush(h.available()&&!h.busy());
    const j=this.j;
    this.zone=home?zoneAt(s.position[0],s.position[2]):'';
    if(h.available()){
      const fresh=mark(j,'visit/'+r);
      if(fresh&&islandIds.includes(r))celebrate('discover');
      const moved=!isHome(r)&&j.choices.last?.value!==r;
      if(moved)choose(j,'last',r);
      if(fresh||moved){this.h.save.write();this.dirty=true}
    }
    const w=this.star.walker;
    if(r==='sun'&&w&&!w.grounded&&w.jumps>0&&surveyed(this.s,'sun').animals>0&&!j.marks.includes('sun/leap')){
      mark(j,'sun/leap');this.h.save.write();this.tell(l('轻盈一跃 · 星光留影','Low-gravity leap · Starlight memory'));
    }
    const k=[r,this.zone,this.s.meta?.revision,this.star.field?.sites.length,this.atlas.local?.goods.entries.length,beijingDay(),s.position[2]>142,s.position[0]>31].join('/');
    if(this.dirty||k!==this.key){
      this.key=k;this.refresh();
    }
    {
      const g=this.current,stamp=r+'/'+g?.id+'/'+(this.pin??'')+'/'+j.steps;
      if(this.stamp!==stamp&&g&&h.available()&&!h.busy()){
        this.cancelAuto();this.stamp=stamp;
        if(!this.hidden&&!g.action&&!this.tracked&&this.pin===g.id)
          this.route(g);
      }
    }
    if(this.aim&&this.current?.id.startsWith('preserve-')&&(this.next-=this.elapsed)<=0){
      this.next=2;this.aim=this.target?.position;if(!this.aim)this.dirty=true;
    }
    this.paint(this.elapsed);this.elapsed=0;
  }
}
