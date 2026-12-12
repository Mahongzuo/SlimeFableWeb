import * as T from 'three';
import {spawnPackModel} from '../home/model-pack';
import {phase} from '../life/farming';
import {routineListeners} from '../life/daily-routine';
import {tx} from '../i18n/locale';
import {chime} from '../whale-post/runtime';
import {has,remember,trials,collectFacts,badges,routineFacts,trialId} from './first';
import {activities,followups,touch} from './activity';
import {l} from './projects';
import {pads} from './places';
import type {Host,JourneyDirector} from './director';

type Tip={key:string;line:string;end:number};
class HintPresenter{
  tip?:Tip;
  clear(){
    if(!this.tip)return;
    this.tip=undefined;
    document.querySelectorAll('.jr-pulse').forEach(e=>e.classList.remove('jr-pulse'));
  }
  start(key:string,line:string,t:number,selector:string){
    this.clear();this.tip={key,line,end:t+4.6};
    if(selector)document.querySelectorAll<HTMLElement>(selector).forEach((e,i)=>{
      e.style.setProperty('--jr-delay',key==='intro'?i*.24+'s':'0s');e.classList.add('jr-pulse');
    });
  }
}
class CompanionReactions{
  private visitor?:ReturnType<typeof spawnPackModel>;
  private age=0;
  constructor(private h:Host){}
  frame(dt:number,active:boolean){
    if(!active){
      if(this.visitor){this.visitor.group.removeFromParent();this.visitor.dispose();this.visitor=undefined}
      return;
    }
    const {s,scene}=this.h;
    if(!this.visitor){
      this.visitor=spawnPackModel(T,'ranch-capybara',.68,{outline:false,placeholder:false,phaseOffset:0});
      scene.add(this.visitor.group);this.age=0;
    }
    this.age+=dt;
    const [x,y,z]=s.position,angle=s.yaw-.85,r=1.5+Math.max(0,2-this.age)*1.25;
    const u=x-r*Math.sin(angle),v=z-r*Math.cos(angle),g=this.visitor.group;
    const floor=s.world.support(u,v,y+.5,true)??s.world.terrain(u,v)??y;
    g.visible=Math.abs(floor-y)<.65;
    g.position.set(u,floor+.015+.12*Math.max(0,Math.sin((this.age-2)*6))*Number(this.age>2&&this.age<2.55),v);
    g.rotation.y=angle;this.visitor.setPose?.(this.age<2?'walk':'notice');
  }
}
export class OnboardingDirector{
  private t=0;private idle=0;private last=-50;private next=0;
  private pending='';private until=0;private revision=-1;private changed=false;
  private hints=new HintPresenter();
  private friends:CompanionReactions;
  private actions=0;
  private previous=1;
  private seen=new Set<string>();
  private badges=new Set<string>();
  private near:ReturnType<typeof activities>=[];
  constructor(private d:JourneyDirector,private h:Host){
    const j=d.j;
    this.friends=new CompanionReactions(h);
    collectFacts(d.s,j);
    this.bind();
    for(const [id] of badges)if(has(j,id))this.badges.add(id);
    h.s.skills.firstCast=trials(()=>d.j,()=>h.native()&&d.onMainland(),()=>h.save.syncFromStorage(),()=>{
      this.actions++;this.hints.clear();this.idle=0;
      h.save.write();
    });
  }
  private bind(){
    routineListeners.set(this.d.s.life,kind=>{
      const id=routineFacts[kind];if(id)this.action(id);
      if(kind==='sport_match'&&this.h.racing())this.action('race');
      if(kind==='farm_harvest'||kind==='fish_catch')this.h.react();
    });
  }
  action(id:string){
    if(!remember(this.d.j,id))return;
    this.changed=true;this.idle=0;
    if(['clone','water','map','track','orchard','practice'].includes(id))this.queue(id);
    this.hints.clear();
  }
  switched(id:number){
    this.action('element/'+this.previous);this.previous=id;
    this.action('element/'+id);this.action('switch');
  }
  private queue(id:string){this.pending=id;this.until=this.t+14}
  observe(){
    const {d,h}=this,j=d.j,s=h.s;
    if(h.map.open)this.action('map');
    if(h.map.trackedId)this.action('track');
    if(h.driving())this.action('sail');
    if(h.summoned())this.action('summon');
    if(s.swimming)this.action('swim');
    if(s.submerged&&s.keys.has('KeyC'))this.action('dive');
    if(s.submerged&&has(j,'dive')&&has(j,'marine'))this.action('deep');
    if(s.umbrellaOpen)this.action('glide');
    if(s.cling)this.action('cling');
    if(s.spread>.6&&!s.swimming)this.action('spread');
    if(s.jumps>=2)this.action('double');
    if(this.revision!==d.s.meta?.revision||this.changed){
      this.bind();
      const n=j.marks.length;
      collectFacts(d.s,j);
      for(const [id] of badges)if(!this.badges.has(id)&&has(j,id)){
        this.badges.add(id);this.queue(id);
      }
      if(this.changed||n!==j.marks.length){this.changed=false;h.save.write()}
      this.revision=d.s.meta?.revision??0;
    }
  }
  get inviting(){return this.hints.tip?.key==='meet'}
  frame(dt:number,enabled:boolean){
    this.friends.frame(dt,enabled&&this.inviting);
    if(!enabled&&this.inviting)this.hints.clear();
  }
  stop(){this.hints.clear();this.friends.frame(0,false)}
  tick(dt:number,enabled:boolean){
    this.t+=dt;
    const {h,d,hints,t}=this,s=h.s,j=d.j,life=d.s.life;
    const [x,,z]=s.position,moving=Math.hypot(s.velocity[0],s.velocity[2])>.52;
    if(!enabled||s.humanoid){this.idle=0;if(d.j.choices.hide?.value==='1'||!d.onMainland())this.pending='';this.stop();return}
    if(h.focused()){
      this.idle=0;this.stop();return;
    }
    if(moving){this.idle=0;this.action('move')}else this.idle+=dt;
    if(hints.tip&&(t>hints.tip.end||hints.tip.key==='meet'&&moving))hints.clear();
    const did=(id:string)=>has(j,id);
    const show=(key:string,line:string,selector='',once=true)=>{
      if(this.seen.has(key)||once&&did('hint/'+key))return;
      this.seen.add(key);
      if(once){remember(j,'hint/'+key);this.changed=true}
      hints.start(key,line,t,selector);return line;
    };
    const base=did('skill')&&did('switch');
    const nearby=Math.hypot(x-1.5,z-17)<8&&!did('map')&&!did('build')&&!did('gate');
    const avatars='[data-el],.form-controls [data-member]';
    if(!base&&nearby&&h.native()){
      if(!did('hint/intro')&&!did('move')&&!did('skill'))return show('intro',l('你是一只可以自由变换六种属性的史莱姆。','You’re a slime with six elements. Switch freely!'),avatars);
      if(did('move')&&!did('skill')&&!did('hint/dash')){
        const spell=tx(s.skills.canCast(s.element,'E').def.name);
        return show('dash',(touch()?l('点一下','Tap '):l('按 E 试试','Press E for '))+spell+(s.element===1?l('，看能滑出去多远！',' — how far can you go?'):''),'[data-skill="E"],[data-form-action="E"]');
      }
      if(did('skill')&&!did('switch')&&!hints.tip){
        if(s.element===1&&did(trialId(1,'E'))&&!did(trialId(1,'R'))&&!did('hint/storm'))return show('storm',touch()?l('点岚刃，看看它如何折返。','Tap Gale Blade and watch it return.'):l('按 R 掷出岚刃，看看它如何折返。','Try R and watch the blades return.'),'[data-skill="R"],[data-form-action="R"]');
        if(!did('hint/switch'))return show('switch',touch()?l('点另一个头像，试试新的属性。','Tap another portrait to change element.'):l('按 1–6 切换属性，每种都有三个招式。','Switch with 1–6. Each element has three skills.'),avatars);
      }
    }
    if(hints.tip&&moving&&!['intro','dash','storm','switch'].includes(hints.tip.key))hints.clear();
    if(hints.tip)return hints.tip.line;
    if(moving||!s.grounded&&!s.swimming||this.idle<.7)return;
    if(this.pending&&t<this.until&&this.pending!=='pet'){
      const key=this.pending;this.pending='';
      const b=badges.find(([id])=>id===key),next=followups();
      const line=next[key as keyof typeof next]??(b?l('我的第一次 · ','Firsts · ')+l(b[1],b[2]):'');
      if(line){if(b)chime(1);return show('win/'+key,line,'',false)}
    }
    if(!base&&nearby&&this.idle<30)return;
    if(base&&!life.home?.ranch?.starter&&!did('pet')&&!did('hint/meet')&&s.grounded&&!s.swimming&&this.idle>1.5&&
        (Math.hypot(x-1.5,z-17)<6||d.inPark())){
      return show('meet',touch()?l('一只小水豚凑了过来。点这里认识伙伴。','A little capybara! Tap here to meet a friend.'):l('一只小水豚凑了过来。按 F 认识伙伴。','A capybara approaches. Press F to meet a friend.'));
    }
    if(t<this.next)return;
    this.next=t+1;
    if(did('water')&&!did('harvest')&&!did('hint/ripe')&&Object.values(life.plots).some(p=>phase(p,Date.now())==='ripe'))
      return show('ripe',l('小苗长大了！有空去收获吧。','Your first crop is ready to harvest.'));
    if(t-this.last<45)return;
    const suggest=(key:string,text:string,selector='')=>{
      const line=show(key,text,selector);if(line)this.last=t;return line;
    };
    if(s.swimming&&!did('dive')&&!did('hint/dive'))return suggest('dive',touch()?l('点下潜看鱼群，跳跃浮出水面。','Dive to see fish. Jump to surface.'):l('按住 C 下潜，空格上浮。','Hold C to dive. Space to surface.'));
    if(d.j.steps<5&&Math.hypot(x-pads.porch[0],z-pads.porch[2])<3&&!did('hint/chime'))
      return suggest('chime',l('风铃缺了一片。想找找看？在手账选「风从哪里来」。','A missing chime! Choose Where the wind starts in the journal.'));
    this.near=activities(d.s,j,d.localMarkers(),s.position,s.yaw);
    const near=this.near.find(v=>!v.g.done&&v.distance<(v.key==='gate'?3:7)&&!did('hint/'+v.key));
    if(near)return suggest(near.key,near.g.clue);
    if(!did('build')&&d.inPark()&&!did('hint/build'))return suggest('build',touch()?l('打开建造，试着在空地设计一座小院。','Open Build to design a courtyard.'):l('按 V 开始建造，在「建造灵感」里选一座小院。','Press V and pick a courtyard in Design ideas.'));
    if(this.idle<30)return;
    const opts=[
      [this.actions>=3?'practice':'','',this.near.find(v=>v.key==='practice')?.g.clue],
      ['build','',touch()?l('点建造，在空地上设计一座小院。','Tap Build to design a courtyard.'):l('按 V，挑一个建造灵感，做出自己的小院。','Press V to try a courtyard design.')],
      ['map','.hm-mini',touch()?l('点小地图，选一个想去的地点追踪。','Tap the minimap to track a place.'):l('按 M，选一个想去的地点追踪。','Press M and track a destination.')],
      ['glide','',l('连跳两次，再跳一次就能撑伞滑翔。','Double jump and jump again to glide.')],
      ['clone','',touch()?l('在快捷菜单试试分身和召回。','Try Clone and Recall in the quick menu.'):l('按住 G 点击发射分身，按住 X 召回。','Hold G and click to send a clone. Hold X to recall.')],
      ['spread','',touch()?l('按住摊开，试试穿过低矮的缝隙。','Hold Spread to squeeze under a gap.'):l('按住 C 摊开，可以钻过低矮的缝隙。','Hold C to slide under low gaps.')],
      ['orchard','',l('梯田西侧有苹果园，走近成熟的果树采果。','Pick ripe apples west of the terraces.')],
      [did('harvest')?'craft':'','',l('在手账工坊查看配方，用收获的材料加工。','Check recipes in the journal workshop to process crops.')]
    ];
    for(const [id,sel,text] of opts)if(id&&text&&!did(id)&&!did('hint/'+id))return suggest(id,text,sel);
    const pick=this.near.find(v=>!v.g.done&&!did('hint/'+v.key));
    if(pick)return suggest(pick.key,pick.g.text+' · '+pick.g.clue);
  }
}
