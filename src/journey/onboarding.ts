import {activeAnimal} from '../home/ecology/seasons';
import {fairy,celebrate,detailedSound} from '../audio/fairy';
import {allOrchardTrees,fruitReady} from '../life/orchard';
import {ecologyCatalog,ecologyPoint,ecologySeen} from '../home/ecology/catalog';
import {specialtyById} from '../../content/atlas-goods';
import {phase} from '../life/farming';
import {routineListeners} from '../life/daily-routine';
import {awardCare} from '../life/companion-care';
import {beijingDay} from '../life/clock';
import {today,deliver} from '../life/requests';
import {CROPS,ITEMS} from '../life/catalog';
import {tx} from '../i18n/locale';
import {BUILD_ITEMS} from '../home/build-catalog';
import type {Vec} from '../slime/types';
import type {MapMarker} from '../home/people/map';
import {has,remember,trials,collectFacts,routineFacts} from './first';
import {fishLesson} from './recommend';
import {active,advance,caption,complete,cursor,done,lesson,lessons,suggest,track,type Lesson} from './lessons';
import {signals,teachingSowing} from './signals';
import {choose,mark, type Project} from './state';
import {l,night,surveyed} from './projects';
import {islandIds,wind} from './guide';
import {pads,bend,windTarget} from './places';
import {layout,designs} from './design';
import {expansionTip} from './arrival';
import {Coach} from './coach';
import type {Host,JourneyDirector} from './director';

const events=new Set(lessons.flatMap(q=>q.steps.map(s=>s[0])));
const near=(p:Vec,v:Vec)=>Math.hypot(p[0]-v[0],p[2]-v[2]);
const touchHints:Record<string,[string,string]>={
  move:['推动左下角摇杆，向前走几步。','Push the left stick to walk forward.'],
  look:['在画面空白处左右拖动，看看四周。','Drag an empty part of the screen to look around.'],
  letter:['走到临水亭，点互动读信。','Tap Interact at the pavilion to read your letter.'],
  jump:['轻点右下角的跳跃。','Tap Jump at the bottom right.'],
  dodge:['推摇杆，点闪避向前突进。','Push the stick and tap Dodge.'],
  basic:['面向练习木桩，点普攻打中木桩。','Face a practice post and tap Attack to hit it.'],
  switch:['点左侧另一个头像切换属性。','Tap another portrait to change element.'],
  spell:['点右下方任意亮起的技能释放。','Tap a ready skill on the right.'],
  lift:['选风属性，长按右下角跳跃升空。','Choose Wind, then hold Jump to rise.'],
  water:['点蓝色水属性头像，靠近幼苗点浇水。','Tap the blue Water portrait. Tap Water near the sprout.'],
  cast:['在柳岸钓台点互动，再点水面抛竿。','Tap Interact at Willow Pier, then tap the water to cast.'],
  map:['点右上角小地图，查看目的地。','Tap the minimap to see destinations.'],
  person:['点小地图追踪问号，靠近交谈。','Track a ? on the minimap. Walk up and talk.'],
  helm:['在柳岸码头点启航，靠近舵轮点掌舵。','Tap Sail at Willow Pier, then Helm by the wheel.'],
  sail:['按住前进箭头，驶出十米。','Hold Forward and sail 10 m.'],
  turn:['保持前进，用左右箭头转弯。','While moving, use the side arrows to steer.'],
  brake:['前进时按住后退箭头减速。','Hold Reverse to slow down while moving.'],
  deck:['点松舵，站到甲板上。','Tap Release helm to stand on deck.'],
  boatdive:['点潜水，从船边下水。','Tap Dive to enter the water.'],
  board:['点上浮，靠近绳梯点登梯。','Tap Rise, then Board by the ladder.'],
  dock:['驾船驶回绿色泊位，点靠港。','Steer to the green berth and tap Dock.'],
  dive:['游到深水，看到潜水按钮后点按。','Swim into deeper water and tap Dive.'],
  surface:['点上浮，回到水面。','Tap Rise to return to the surface.']
};
const localIntro='adventure-route';
export class OnboardingDirector{
  private opened=false;
  private legacy:boolean;
  private opening=false;
  private revision=-1;
  private changed=false;
  private elapsed=0;
  private view=NaN;
  private previous=1;
  private lastWater?:{id:number;time:number};
  private airHit=0;
  private glideYaw=0;
  private gliding=false;
  private jumped=false;
  private lastFlight='';
  private beforeStar=false;
  private previousFish='';
  private stamp='';
  private timer=0;
  private clock=0;
  private coach=new Coach(this);
  private destination?:Vec;
  private marker?:MapMarker;
  private walked=Infinity;
  private candidate='';
  private retry=0;
  private flyingKite=false;
  private ripe='';
  private issued=false;
  private selectPlot='';
  constructor(readonly d:JourneyDirector,readonly h:Host,fresh:boolean){
    const j=d.j,life=d.s.life,home=life.home;
    this.legacy=!fresh||!!(home?.ranch?.animals.length||home?.placed.length||d.s.visited.length||d.s.completed.length||Object.keys(life.dex).length);
    collectFacts(d.s,j);
    this.bind();
    h.s.skills.firstCast=trials(()=>d.j,()=>h.native()&&d.onMainland(),()=>h.save.syncFromStorage(),()=>h.save.write());
    if(!j.marks.includes('learn/v1')){
      this.opening=true;
      this.backfill();
      if(!this.legacy)track(j,'arrival');
    }else if(!home?.ranch?.starter&&!home?.ranch?.animals.length&&!home?.ranch?.memorials?.length){
      // Reloading before choosing a pet is not an explicit deferral.
      this.legacy=false;this.opening=true;
    }
  }
  get j(){return this.d.j}
  get canAdopt(){
    const ranch=this.d.s.life.home?.ranch;
    return !ranch?.starter&&!ranch?.animals.length&&!ranch?.memorials?.length;
  }
  choosePet(later:boolean){
    if(!this.canAdopt||!this.h.available())return;
    if(!later){this.h.adopt();return;}
    const ranch=this.d.s.life.home?.ranch;
    if(ranch){ranch.starter='later';this.h.save.write();}
    this.h.ui.toast(l('可从手账的「我的旅程」领养伙伴。','Adopt later in the Journal under My Journey.'));
  }
  get fishingTip(){return fishLesson(this.d.s.life.records['angling-mode']===0)}
  get current(){return active(this.j)}
  get page(){return this.current?cursor(this.j,this.current):0}
  get cursorLearned(){return done(this.j,'cursor')}
  learnCursor(){
    if(!mark(this.j,'learn/cursor'))return false;
    this.h.save.write();return true;
  }
  get hidden(){return this.j.choices.hide?.value==='1'}
  get folded(){return !!this.j.choices['learn/fold']?.value}
  get reviewing(){return !!this.current&&this.j.choices['learn/repeat']?.value===this.current.id&&!!this.step&&done(this.j,this.step[0])}
  review(){
    if(!this.reviewing)return;
    // Only turn the page for an already verified action. Never emit a gameplay event.
    choose(this.j,'learn/page',String(cursor(this.j,this.current!)+1));this.d.commit();
  }
  get step(){const q=this.current;return q?.steps[cursor(this.j,q)]}
  get order(){return today(this.d.s.life,beijingDay()).find(q=>!q.done&&q.id===this.j.choices['learn/order']?.value)}
  get guideTarget(){return this.hidden||this.folded?undefined:this.destination}
  get guiding(){return !!this.current&&!this.hidden}
  ready(){this.opened=true}
  open(tab='adventure'){
    this.d.journal.tab(tab);this.h.open();
  }
  private bind(){
    const life=this.d.s.life;
    teachingSowing.set(life,()=>this.guiding&&!this.folded&&this.step?.[0]==='plant'&&(life.home?.sprinklerChargedUntil??0)<=Date.now());
    signals.set(life,(id,key)=>{
      if(id==='kite-start'||id==='kite-end'){this.flyingKite=id==='kite-start';return}
      if(id==='kite-ring'){
        const fresh=mark(this.j,'first/kite');
        if(fresh||key==='peak')this.h.react();
        this.changed=true;return;
      }
      if(key&&['plant','water','warm','pollen','harvest'].includes(id)){
        this.selectPlot=id==='harvest'?'':key;
        choose(this.j,'learn/plot',this.selectPlot);
        if(id==='harvest'&&this.current?.id==='sow'&&this.j.choices['learn/repeat']?.value!=='sow'){
          // A mature crop can be collected without watering again.
          this.fact('plant');this.fact('water');
        }
      }
      this.action(id);
    });
    routineListeners.set(life,kind=>{
      const fact=routineFacts[kind];if(fact)this.action(fact);
      const v=this.h.session();
      if(kind==='sport_match'&&v.sport)this.action('sport-'+v.sport);
      if(kind==='fish_catch'&&v.mode==='fishing')this.action('seafish');
      if((kind==='sport_match'||kind==='fish_catch')&&life.people?.following)this.action('together');
      if(kind==='ecology_spot')this.action('observe');
      if(kind==='drift_bottle')this.action('bottle');
      if(kind==='farm_harvest'||kind==='fish_catch'||kind==='sport_match'||kind==='people_duel')this.reward();
    });
  }
  private backfill(){
    const {s,j}=this.d,a=s.life;
    for(const k of ['move','jump','switch','plant','water','harvest','fish','person','cook','craft','orchard','summon','atlas','planet','island','map','spread','clone','duel','marine','swim'])if(has(j,k))this.fact(k);
    if(has(j,'skill'))this.fact('spell');
    if(has(j,'harvest')){this.fact('plant');this.fact('water')}
    if(has(j,'fish')){this.fact('hook');this.fact('cast')}
    if(Object.keys(a.dex).some(k=>k.startsWith('ecology-')))this.fact('observe');
    if(s.homeDaily?.shards.length||s.shards.length)this.fact('shard');
    if(a.requests?.list.some(r=>r.done)){this.fact('accept');this.fact('deliver')}
    if(has(j,'planet'))this.fact('launch');
    if(a.home?.anchorsLit?.length)this.fact('map');
    if(a.records['voyage-distance']){this.fact('helm');this.fact('sail')}
    this.scan(true);
  }
  private fact(id:string){
    if(events.has(id)&&mark(this.j,'learn/'+id))this.changed=true;
  }
  private scan(initial=false){
    const {s,j}=this.d,a=s.life,h=a.home;
    if(!h)return;
    const check=(key:string,value:unknown)=>{
      if(!value||done(j,key))return;
      if(initial)this.fact(key);else this.action(key);
    };
    check('six',has(j,'six'));
    check('anchor',h.anchorsLit?.length);
    check('gate',s.completed.length||s.homeDaily?.gates.length);
    check('plant',Object.values(a.plots).some(Boolean));
    check('place',h.placed.length||h.voxels?.length);
    check('expand',h.expansions.length);
    check('house',h.placed.some(p=>p.house));
    check('garden',layout(designs()[0].items,h.placed).length===3);
    check('snapshot',h.snapshots?.length);
    check('observe',Object.keys(a.dex).some(k=>k.startsWith('ecology-')));
    check('tree',h.trees?.length);
    check('habitat',h.placed.some(p=>BUILD_ITEMS[p.itemId]?.attracts?.length));
    check('pond',Object.values(h.fishing?.ponds??{}).some(v=>v.count>0));
    if(initial)check('visitor',Object.keys(h.visitors).length);
    check('museum',Object.values(h.museum??{}).some(v=>v.length));
    check('daily',a.dailyRoutine?.tasks.some(t=>t.done));
    check('tame',Object.values(a.invasion?.pages??{}).some(v=>v&&v.wins>0));
    check('invite',a.people?.following);
    check('chime',j.steps===5);
    check('nocturne',night(s));
    for(const p of ['market','park','sky','music'] as const)check(p,j.marks.includes('event/'+p));
    check('rehearse',j.marks.includes('event/fair'));check('fair',j.marks.includes('order/fair'));
    check('goods',Object.keys(a.dex).some(k=>specialtyById.has(k)));
    for(const id of Object.keys(a.stars??{})){
      const v=surveyed(s,id);
      check('alien',v.animals);check('sample',v.sample);
    }
    const order=j.choices['learn/order']?.value;
    if(order&&!this.order){
      choose(j,'learn/order','');
      this.changed=true;
    }
  }
  action(id:string){
    if(remember(this.j,id)){
      this.changed=true;
      if(['plant','water','harvest','orchard','fish','sport','pet','practice','sail','build','clone'].includes(id)){
        choose(this.j,'learn/moment',id);
        if(!this.hidden&&!this.current&&['harvest','fish','sport','build'].includes(id))this.h.react();
      }
    }
    if(!events.has(id))return;
    const q=this.current,result=advance(this.j,id);
    if(!result.first&&!result.progress)return;
    this.changed=true;
    if(result.progress){this.timer=0;this.retry=0;this.release()}
    if(result.first&&result.finished&&q){
      if(!this.hidden)celebrate('task');
      this.reward();
      if(!this.hidden)this.h.react();
    }
    else if(!this.hidden&&result.progress&&!detailedSound())fairy(id==='letter'?'unlock':'step',.5);
    if(result.first&&id==='shard')this.reward();
    if(id==='letter'&&q?.id==='welcome'&&!this.hidden&&!this.folded)this.open('invites');
  }
  private reward(){
    const pet=this.d.s.life.home?.ranch?.animals.find(a=>a.following);
    if(pet&&awardCare(pet,'outings')){this.changed=true;this.h.react()}
  }
  practice(basic:boolean,el:number,id:number,air:boolean,step:number){
    if(!this.hidden&&!this.h.session().manual)this.d.feedback.hitTarget(el===3&&this.lastWater?.id===id&&this.h.s.elapsed-this.lastWater.time<10);
    this.action('practice');
    const t=this.h.s.elapsed;
    if(basic){
      this.action('basic');
      if(air&&this.airHit>0&&t-this.airHit<1.6&&step>0)this.action('airhit');
      this.airHit=air?t:0;
    }
    if(el===0)this.lastWater={id,time:t};
    if(el===3&&this.lastWater?.id===id&&t-this.lastWater.time<10)this.action('reaction');
  }
  switched(id:number){
    this.action('element/'+this.previous);this.previous=id;
    this.action('element/'+id);this.action('switch');
  }
  private release(){
    if(this.h.map.trackedId===localIntro)this.h.map.cancel();
    this.marker=undefined;this.destination=undefined;this.walked=Infinity;this.issued=false;
    this.h.lead();this.coach.clearLight();
  }
  start(id:string,repeat=false){
    const q=lesson(id);if(!q)return;
    choose(this.j,'learn/return','');
    this.h.close();this.release();this.d.unpin(false);
    if(id!=='orders'||!this.hidden)choose(this.j,'hide','');
    track(this.j,id,repeat);
    this.stamp='';this.timer=0;this.retry=0;this.view=this.h.s.yaw;
    this.d.commit();
    if(id==='chime'&&this.j.steps<5)this.d.startWind();
    if(id==='yard'&&this.d.onMainland())this.d.startBuild('garden');
  }
  pause(){
    this.release();track(this.j,'');
    if(this.d.pinId==='wind'||this.d.pinId?.startsWith('site-'))this.d.unpin(false);
    this.d.commit();
  }
  skip(){
    const q=this.current;if(!q)return;
    this.pause();
    if(!this.h.available())return;
    if(q.trail==='welcome'){this.open('invites');return}
    const next=suggest(this.j,q)[0];if(next&&next.trail===q.trail)this.start(next.id);
    else if(this.h.available())this.open('trails');
  }
  hide(){
    choose(this.j,'hide',this.hidden?'':'1');this.release();this.d.cancelAuto();this.d.commit();this.coach.clear();
  }
  fold(){
    choose(this.j,'learn/fold',this.folded?'':'1');this.release();this.d.commit();this.coach.clear();
  }
  atBoard(){
    const board=this.h.sites().find(s=>s.id==='request-board');
    return !!board&&this.d.onMainland()&&near(this.h.s.position,board.position)<2.5;
  }
  accept(id:string){
    const order=today(this.d.s.life,beijingDay()).find(r=>r.id===id&&!r.done);
    if(!order)return;
    fairy('unlock');choose(this.j,'learn/order',id);this.action('accept');
    this.start('orders',done(this.j,'deliver'));
    if(this.j.choices['learn/repeat']?.value)this.action('accept');
    this.d.commit();
  }
  deliver(id:string){
    this.h.save.syncFromStorage();
    if(!this.atBoard()||this.order?.id!==id)return false;
    const res=deliver(this.d.s.life,beijingDay(),id);if(!res.ok)return false;
    fairy('reward');this.action('deliver');choose(this.j,'learn/order','');this.d.commit();
    this.h.ui.toast(l('交付成功 · 贝壳 +','Delivered · Shells +')+res.reward);return true;
  }
  get markerList(){return this.marker?[this.marker]:[]}
  spots(){
    if(this.step?.[0]!=='letter')return [];
    return [{id:'arrival-letter',position:pads.porch,radius:2.3,prompt:()=>({title:l('阿海叔的来信','A letter from Hai'),sub:l('F · 读信，挑选冒险','F · Read and choose an adventure')}),act:()=>{this.action('letter');this.d.commit()}}];
  }
  private observe(v:ReturnType<Host['session']>){
    const {s,map,stars,atlas}=this.h,j=this.j;
    if(map.open)this.action('map');
    if(map.trackedId&&map.trackedId!==localIntro)this.action('track');
    if(this.h.summoned())this.action('summon');
    if(v.ally)this.action('form');
    if(stars.active){
      if(stars.phase==='chart'||stars.phase==='cruise')this.action('launch');
      if(stars.phase==='walk'){this.beforeStar=true;this.action('planet')}
    }else if(this.beforeStar&&this.d.onMainland()){this.beforeStar=false;this.action('return')}
    if(atlas.active&&!atlas.loading)this.action('atlas');
    if(islandIds.includes(this.d.region))this.action('island');
    if(v.seaSurface&&s.swimming)this.action('swim');
    if(v.mode==='boat')this.action('helm');
    if(v.flight==='takeoff'||v.flight==='cruise')this.action('takeoff');
    if(v.flight==='moored'&&this.lastFlight==='approach')this.action('fly');
    if(!v.flight&&this.lastFlight==='moored'&&done(j,'fly'))this.action('shore');
    this.lastFlight=v.flight??'';
    if(v.fish&&['cast','wait','bite','reel'].includes(v.fish))this.action('cast');
    if(v.fish==='reel')this.action('hook');
    if(v.fish==='escaped'&&this.previousFish!=='escaped')this.retry++;
    this.previousFish=v.fish??'';
    if(v.state!=='play'||!this.d.onMainland()||v.mode!=='idle'||v.reading||v.pet||s.inputLock)return;
    if(!Number.isFinite(this.view))this.view=s.yaw;
    if(Math.abs(s.yaw-this.view)>.13)this.action('look');
    if(Math.hypot(s.velocity[0],s.velocity[2])>.6)this.action('move');

    if(s.cling){this.action('cling');this.action(s.cling.ladder?'ladder':'wall')}
    if(s.spread>.6&&!s.swimming)this.action('spread');
    if(s.jumps>=2)this.action('double');
    if(s.umbrella.lifting){this.action('lift');this.jumped=true}
    if(s.umbrellaOpen&&!s.umbrella.lifting&&!s.grounded&&s.velocity[1]<=0){
      if(!this.gliding)this.glideYaw=s.yaw;
      this.gliding=true;
      if(Math.hypot(s.velocity[0],s.velocity[2])>.4)this.action('glide');
      if(Math.abs(s.yaw-this.glideYaw)>.21||s.keys.has('KeyA')||s.keys.has('KeyD'))this.action('steer');
      if(s.jumps>=2&&!this.jumped)this.action('triple');
    }
    if(s.grounded){
      if(this.gliding)this.action('land');
      else if(this.jumped&&this.current?.id==='lift')this.retry++;
      this.jumped=this.gliding=false;this.airHit=0;
    }
  }
  private target(key:string):Vec|undefined{
    const {s}=this.d,a=s.life,p=this.h.s.position;
    if(key==='letter')return p[2]<23&&p[0]<4.6?bend:pads.porch;
    if(key==='wind')return windTarget(this.j.steps,p);
    if(key==='piece'){
      const daily=s.homeDaily;
      const spots=daily?.spots.filter(v=>!daily.shards.includes(v.id))??[];
      const v=spots.find(m=>m.id===this.candidate)??spots.sort((x,y)=>Math.hypot(x.x-p[0],x.z-p[2])-Math.hypot(y.x-p[0],y.z-p[2]))[0];
      this.candidate=v?.id??'';
      if(v)return [v.x,v.y,v.z];
    }
    if(key.startsWith('site-'))return pads[key.slice(5) as Project];
    if(key==='bed'){
      const plots=this.h.sites().filter(m=>/^(farm-\d|home-plot-)/.test(m.id)),step=this.step?.[0];
      const empty=plots.filter(m=>!a.plots[m.id]);
      const keep=this.selectPlot||this.j.choices['learn/plot']?.value;
      const best=plots.find(m=>m.id===keep&&a.plots[m.id]&&step!=='plant')??plots.find(m=>{
        const v=a.plots[m.id];return step==='plant'?!v:v&&(step==='harvest'?phase(v,Date.now())==='ripe':step==='warm'?!v.warmBoost:step==='pollen'?!v.pollinated:v.watered<=Date.now());
      })??plots.find(m=>a.plots[m.id])??empty[0];
      if(best){
        this.selectPlot=best.id;
        if(a.records['gift-seeds']&&!a.plots[best.id]&&!Object.keys(CROPS).some(id=>a.bag[id]>0))key='farm-seeds';
        else return best.position;
      }
    }
    if(key==='creature'){
      const candidates=ecologyCatalog.filter(s=>s.zone==='harbor'&&activeAnimal(s.id)&&!ecologySeen(a,s))
        .map(v=>ecologyPoint(v,a.sailing?.waters))
        .sort((u,v)=>Math.hypot(u.x-p[0],u.z-p[2])-Math.hypot(v.x-p[0],v.z-p[2]));
      const point=candidates[0];
      if(point)return [point.x,this.h.s.world.terrain(point.x,point.z)??0,point.z];
    }
    if(key==='orchard'){
      const trees=allOrchardTrees(a),tree=trees.find(v=>fruitReady(v,Date.now()))??trees[0];
      if(tree)return [tree.x,this.h.s.world.terrain(tree.x,tree.z)??0,tree.z];
    }
    if(key==='lighthouse'){
      const place=a.home?.placed.find(o=>o.itemId==='build-lighthouse');
      if(place)return [place.x,place.y,place.z];
    }
    const markers=this.d.localMarkers().filter(m=>m.id!==localIntro);
    const match=markers.filter(m=>key==='person'||key==='friend'?m.id.startsWith('visitor-'):key==='creature'?m.kind==='animal'&&!m.id.startsWith('ranch-pet'):key==='beast'?m.kind==='animal'&&m.id.startsWith('wild-'):key==='orchard'?m.id.includes('orchard'):m.id===key);
    const score=(m:MapMarker)=>near(m.position,p)+(m.island&&m.island!=='home'?1000:0)+(key==='person'&&m.kind==='known'||key==='friend'&&m.kind==='unknown'?300:0);
    const m=match.sort((a,b)=>score(a)-score(b))[0];
    if(m?.island&&m.island!=='home')return markers.find(v=>v.id==='outer-chart')?.position;
    return m?.position;
  }

  private guidance(v:ReturnType<Host['session']>,q:Lesson){
    const step=this.step!;
    let [id,zh,en,key='',light='']=step,line=l(zh,en);
    const life=this.d.s.life;
    const touch=matchMedia('(pointer:coarse)').matches;
    if(touch&&touchHints[id])line=l(...touchHints[id]);
    if(!touch&&id==='look')line=l('移动鼠标，看看四周。','Move the mouse to look around.');
    if(touch&&q.id==='arrival'&&id==='spell')line=l('点右下角亮起的 E 试放技能。','Tap the glowing E at the lower right.');
    if(q.id==='arrival'&&document.body.hasAttribute('data-island-pad')){
      if(id==='move')line=l('推左摇杆走几步。','Move the left stick to walk.');
      if(id==='look')line=l('推右摇杆看看四周。','Move the right stick to look around.');
      if(id==='jump')line=l('按 A 跳起来。','Press A to jump.');
      if(id==='switch')line=l('按 LB 或 RB 换属性。','Press LB or RB to switch elements.');
      if(id==='spell')line=l('按 Y 试放战技。','Press Y to cast a skill.');
    }
    if(id==='lift'&&this.h.s.element!==1)light='wind';
    if(id==='water'&&this.h.s.element!==0)light='water';
    if(id==='warm'&&this.h.s.element!==2)light='fire';
    if(id==='pollen'&&this.h.s.element!==1)light='wind';
    if(id==='dive'&&!v.canDive&&v.mode==='idle'){
      line=l('这里不能下潜。沿柳岸码头向外海游，直到出现潜水按钮。','Swim offshore from Willow Pier until Dive appears.');
      if(!v.seaSurface)key='harbor-dock';
    }
    if(['helm','sail','turn','brake'].includes(id)&&v.mode==='deck')line=l('走向船尾舵轮，按 F 或点掌舵。','Go to the stern wheel and press F or tap Helm.');
    if(id==='chime')line=wind(this.j.steps);
    if(id==='deliver'||id==='accept'){
      const r=this.order;
      if(r){
        const item=ITEMS[r.item],count=life.bag[r.item]??0;
        if(count<r.count){
          key=item.kind==='fish'?'fish-harbor-pier':item.kind==='crop'?'bed':'cook-stove';
          line=tx(item.name)+' '+count+'/'+r.count+' · '+(item.kind==='fish'?l('去钓鱼','Go fishing'):item.kind==='crop'?l('去田里种植','Grow at the terraces'):l('去小厨做菜','Cook at the kitchen'));
        }else line=l('带到委托板确认交付','Confirm delivery at the board')+' · '+tx(item.name);
      }else line=l('在岛民委托选一单，次日可重新挑选。','Select a request. New orders arrive daily.');
    }
    if(id==='bottle'&&!life.home?.placed.some(o=>o.itemId==='build-lighthouse')){
      key='';light='build';
      line=l('家园 5 级可建海岬灯塔，建成后每天可拾漂流瓶。','Build Cape Lighthouse from home level 5 to collect bottles daily.');
    }
    if(id==='anchor'&&life.home?.anchorsLit?.includes('home/farm'))key='';
    if(id==='together'&&!life.people?.following){line=l('先和认识的来客交谈，邀请同行。','Talk to a known visitor and invite them along first.');key='friend'}
    if(v.fish&&q.trail==='lake'){
      key='';light='';
      if(v.fish==='aim')line=l('把落点移到水中，按 F 或点击水面抛竿。','Aim at the water. Press F or tap to cast.');
      if(v.fish==='escaped')line=fishLesson(life.records['angling-mode']===0,true);
      if(v.fish==='wait'||v.fish==='cast')line=l('保持等待，浮漂下沉时再提竿。','Wait until the float dips to strike.');
      if(v.fish==='bite')line=l('咬钩了！按 F 或点提竿。','A bite! Press F or tap Strike.');
      if(v.fish==='reel')line=this.fishingTip;
    }
    if(q.id==='boat'&&['sail','turn','brake','deck','boatdive','board','dock'].includes(id)&&v.mode==='idle'&&!v.seaSurface){
      key='harbor-dock';line=l('到柳岸启航，返回船上继续。','Sail from Willow Pier to continue.');
    }
    if(id==='befriend'&&!this.destination&&!this.d.localMarkers().some(m=>m.kind==='animal'&&m.id.startsWith('wild-'))){
      line=l('暂时没有微光野兽。去别处走走，等下一次来访。','No glowing animals nearby. Explore and check back later.');
    }
    if(id==='boatdive'&&!v.canDive)line=l('脱离遭遇后，到甲板点潜水。','Leave the encounter, then dive from the deck.');
    if(id==='dock'&&v.mode==='deck')line=l('先走向船尾舵轮，再次掌舵。','Return to the stern wheel and take the helm.');
    if(id==='boatdive'&&v.mode==='diving')line=l('上浮后从船上再次潜水。','Surface and dive again from your boat.');
    if(q.id==='lift'&&id!=='lift'&&this.h.s.grounded){
      line=l('再次长按风系跳跃升空，松开滑翔。','Rise again with Wind. Hold Jump, then release.');light='jump';
    }
    if(v.playing&&q.trail==='play'){key='';line=l(...q.tip)}
    if(v.building){
      key='';light='';
      if(v.buildGuide&&(id==='expand'||v.buildGuide.dataset.buildGuide==='land'))line=expansionTip(v.buildGuide);
      else if(id==='place')line=l('点选素材，再点空地摆放。预览变红时换个位置。','Choose a piece, then tap open ground. Move red previews away from obstacles.');
      else if(id==='garden')line=l('按菜园清单摆齐田、花圃和茅屋，间距在十米内。','Place the bed, flowers and hut within 10 m of one another.');
    }
    if(key==='bed'){
      const p=life.plots[this.selectPlot||this.j.choices['learn/plot']?.value];
      const status=phase(p,Date.now());
      if(status==='withered')line=l('互动清理枯苗，再选种子。','Clear the wilted plant, then sow again.');
      else if(status==='ripe'&&id!=='deliver')line=l('成熟了！切水后在田边互动收获。','Ripe! Switch to Water and harvest.');
      else if(p&&id==='water'&&p.watered>Date.now()){
        line=l('泥土已经湿润，干燥后可再浇水，成熟后直接收获。','The soil is wet. Water again when dry or harvest when ripe.');
      }
      else if(!p&&id!=='deliver'){
        if(life.records['gift-seeds']&&!Object.keys(CROPS).some(k=>life.bag[k]>0))line=l('先到种子铺补货。','Restock at the seed shop first.');
        else if(id!=='plant')line=l('先互动，种下一颗新种子。','Interact and plant a fresh seed first.');
      }else if(id==='harvest'&&p){
        line=p.weeds?l('切火（2）互动清理杂草。','Use Fire (2) to weed.'):p.watered<Date.now()?l('土干了，切水再浇一次。','Dry soil! Use Water to irrigate again.'):l('幼苗在长大。可先去钓鱼或采果。','Growing. Try fishing or picking apples.');
      }
    }
    if(!this.d.onMainland()){
      key='';
      if(!['ocean','stars'].includes(q.trail)&&!v.playing&&!v.fish&&!v.building)
        line=l('回到凝露岛继续，或在手账中换一条路线。','Return to Dewdrop Island or switch trails in the journal.');
    }
    if((id==='alien'||id==='sample')&&!this.h.stars.active){
      key='star-pad';line=l('从发射台再次出发，到星球表面继续探索。','Board again and land on a planet to continue exploring.');
    }
    if(v.flight||v.playing||v.fish||v.mode!=='idle'&&id!=='dock')key='';
    if(key&&this.h.available()&&!this.h.map.open){
      if(!this.marker||this.clock>1.3||key==='letter'||key==='wind'){
        this.clock=0;
        const pos=this.target(key);
        if(pos){
          this.destination=pos;
          this.marker={id:localIntro,position:pos,label:caption(q),island:'home',kind:'activity',radius:1.4};
        }else this.release();
      }
      if(this.destination){
        const d=near(this.destination,this.h.s.position);
        if(d<this.walked-1){this.walked=d;this.timer=0}
        if(key!=='wind'&&!this.issued&&d>4&&!this.h.map.trackedId){
          this.issued=true;this.h.map.track(localIntro);
        }
        if(!this.h.map.trackedId||this.h.map.trackedId===localIntro)this.h.lead(d>1.8&&d<16?this.destination:undefined);
      }
    }else if(!key&&this.marker)this.release();
    if(light==='interact'&&this.destination&&near(this.destination,this.h.s.position)>3)light='move';
    return {line,light};
  }
  pulse(dt:number){
    this.elapsed+=dt;
    if(this.elapsed<.11)return;
    dt=this.elapsed;this.elapsed=0;this.clock+=dt;
    const {h,d,j}=this,v=h.session();
    if(this.opened&&this.opening&&d.onMainland()&&h.available()&&h.s.ready&&!v.pet){
      this.opening=false;mark(j,'learn/v1');
      if(this.legacy&&!this.hidden)choose(j,'learn/return','1');
      h.save.write();
      // An invitation lives alongside the first action. The player opens the
      // preview renderer explicitly, or keeps walking and returns via Journal.
    }
    this.observe(v);
    if(this.revision!==d.s.meta?.revision||this.changed){
      this.bind();const n=j.marks.length;
      collectFacts(d.s,j);this.scan();
      if(this.changed||n!==j.marks.length){this.changed=false;h.save.write()}
      this.revision=d.s.meta?.revision??0;
    }
    const q=this.current;
    if((this.hidden||this.folded||!q||d.hunting)&&this.marker)this.release();
    if(h.map.open||document.querySelector('dialog[open]')||v.building&&(!v.buildGuide||q?.trail!=='home')||
      !this.opened||this.opening||this.flyingKite||d.hunting||this.hidden||h.stars.active&&(h.stars.phase!=='walk'||!h.stars.panel.hidden||h.stars.inMapView)||h.atlas.loading||v.reading||v.pet||v.manual||h.busy()||!['build','play'].includes(v.state)||document.hidden){
      this.coach.clear();return;
    }
    const parent=v.buildGuide??(h.stars.active||h.atlas.active?h.ui.root:document.body);
    if(this.coach.root.parentNode!==parent)parent.append(this.coach.root);
    const plot=this.selectPlot||j.choices['learn/plot']?.value,plant=d.s.life.plots[plot];
    if(plot&&plant&&phase(plant,Date.now())==='ripe'&&this.ripe!==plot&&!this.folded&&h.available()){
      this.ripe=plot;fairy('ripe');h.react();h.ui.toast(l('田里的作物成熟了，手账中可继续收获。','Your crop is ready. Resume the harvest in the journal.'));
    }
    if(!q){
      if(j.choices['learn/return']?.value&&!this.folded)this.coach.returning();
      else if(this.d.pinId||d.region!=='home'||!h.available())this.coach.clear();
      else {
        const offer=!this.folded&&!v.playing&&!v.fish&&v.mode==='idle'&&!v.flight?d.offer:undefined;
        if(offer)this.coach.offer(offer);
        else this.coach.small(false);
      }
      return;
    }
    const i=cursor(j,q),stamp=[q.id,i,v.buildGuide?.dataset.buildGuide,v.buildGuide?.dataset.reason].join('/');
    if(stamp!==this.stamp){this.release();this.timer=0;this.stamp=stamp;this.retry=0}
    if(this.folded){this.coach.small(true);return}
    const mode=v.building?'build':v.playing||v.fish||v.mode!=='idle'||v.flight?'activity':h.stars.active?'star':'walk';
    if(v.playing&&q.trail!=='play'||v.fish&&q.trail!=='lake'||v.mode!=='idle'&&!['lake','ocean'].includes(q.trail)||h.stars.active&&q.id!=='space'||h.atlas.active&&q.trail!=='stars'){
      this.coach.small(true);return;
    }
    if(!this.step){
      if(h.available())this.coach.finish(q,mode);else this.coach.clear();
      return;
    }
    if(v.fish!=='wait'&&v.fish!=='cast'&&!(plot&&plant&&phase(plant,Date.now())!=='ripe'&&this.step[0]==='harvest'))this.timer+=dt;
    const {line,light}=this.guidance(v,q);
    const aim=this.destination,p=h.s.position;
    const distance=aim?Math.round(near(aim,p)):0;
    const arrows='↑↗→↘↓↙←↖';
    const bearing=aim&&distance>2?arrows[(Math.round((Math.atan2(aim[0]-p[0],p[2]-aim[2])+h.s.yaw)*4/Math.PI)+16)%8]+' '+distance+' m':'';
    this.coach.draw(q,i,line,bearing,light,mode,this.timer>=20||this.retry>=2?2:this.timer>=8?1:0);
  }
  primary(){
    if(!this.h.available()){this.fold();return}
    const key=this.step?.[3],id=this.current?.id;
    if(key?.startsWith('site-'))this.d.open(key.slice(5) as Project);
    else if(id==='orders')this.open('orders');
    else if(id==='yard'||id==='decor'||id==='trees')this.d.startBuild(id==='yard'?'garden':'');
    else if(this.h.available())this.open();
    else this.fold();
  }
}
