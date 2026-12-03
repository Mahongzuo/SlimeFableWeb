import {personById} from '../../../content/people';
import {playCombatCue,playCue} from '../../audio/effects';
import {MagicRuntime} from '../../magic/runtime';
import {SlimeCharacter} from '../../slime/character';
import {elementForKey,elements} from '../../slime/elements';
import {SKILL_KITS} from '../../slime/skills';
import {mountSlimeHud} from '../../ui/slime-hud';
import {DuelStage,duelWorld} from './duel-stage';
import {DuelOpponent} from './duel-opponent';
import {duelHealth} from './duel-rules';
import './duel.css';

interface Host{
  slime:SlimeCharacter;
  beginMatch:(personId:string)=>number;
  finishMatch:(personId:string,seq:number,won:boolean)=>number;
}
type Phase='intro'|'fight'|'result';
function button(label:string,click:()=>void){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b;
}
export class HistoryDuel {
  private pane?:HTMLElement;
  private card?:HTMLElement;
  private bar?:HTMLElement;
  private note?:HTMLElement;
  private actions?:HTMLElement;
  private stage?:DuelStage;
  private actor?:SlimeCharacter;
  private foe?:DuelOpponent;
  private hud?:ReturnType<typeof mountSlimeHud>;
  private bindings?:AbortController;
  private id='';
  private element=0;
  private phase:Phase='intro';
  private help=false;
  private seq:number|null=null;
  private time=0;
  private result='';
  private notice='';
  private noticeUntil=0;
  private wasLocked=false;
  private originalMode:SlimeCharacter['mode']='play';
  private thumbKeys=new Set<string>();
  private lastBoard='';
  constructor(private host:Host){}
  get active(){return !!this.pane;}
  open(id:string,element:number){
    const person=personById.get(id);
    if(this.active||!person||!Number.isInteger(element)||!elements[element])return;
    this.id=id;this.element=element;this.phase='intro';this.help=false;this.seq=null;this.time=0;
    this.result=this.notice=this.lastBoard='';this.noticeUntil=0;
    const home=this.host.slime;this.wasLocked=home.inputLock;this.originalMode=home.mode;
    home.setMenuPointer('duel',true);home.pause();home.inputLock=true;
    const root=this.pane=document.createElement('section');root.className='history-duel';root.setAttribute('aria-label','独立切磋练习场');
    document.body.append(root);document.body.classList.add('history-dueling');
    this.card=document.createElement('section');this.card.className='duel-card';root.append(this.card);
    this.bar=document.createElement('header');this.bar.className='duel-board';
    this.bar.innerHTML='<div><strong></strong><span></span><progress max="160"></progress></div>';
    this.bar.append(button('F1 帮助',()=>this.toggleHelp()),button('退出切磋',()=>this.stop()));root.append(this.bar);
    this.note=document.createElement('div');this.note.className='duel-note';root.append(this.note);
    try{
      this.stage=new DuelStage(root);
      this.actor=new SlimeCharacter(this.stage,{
        mount:root,world:duelWorld(),spawn:[0,0,3],battleTargets:[[0,0,-2.5]],ui:false,input:false,
        elementCombat:true,onCombatCue:playCombatCue,onAction:action=>playCue(action),
        onFire:()=>playCue('shot'),onLand:speed=>{if(speed>1.2)playCue('land');},
        createMagic:a=>new MagicRuntime(a),onToast:msg=>{if(this.phase==='fight')this.toast(msg);},
      }).attach();
      this.actor.ui.id='history-duel-character';
      this.actor.setElement(home.element,true);this.actor.quality=home.quality;
      this.actor.arm=4.6;this.actor.pitch=.22;
      this.foe=new DuelOpponent(this.stage,this.actor,person,element);
      this.foe.target.health=this.foe.target.maxHealth=duelHealth;this.foe.target.name=person.name;
      this.actor.battleAim={target:this.foe.target,hard:false,duel:true,denied:s=>this.toast(s)};
      this.stage.camera.position.set(2.1,2.2,5.6);this.stage.camera.lookAt(0,.85,-1.1);
      this.hud=mountSlimeHud(this.actor,{elements:true,skills:true,health:true},root);
      this.bindings=new AbortController();
      this.bindInput();
      this.paintPanel();
    }catch(error){
      this.stop();throw error;
    }
  }
  private toast(msg:string){this.notice=msg;this.noticeUntil=this.time+1.5;}
  private clearInput(){
    this.actor?.keys.clear();this.actor?.cancelMagicInput();this.thumbKeys.clear();
  }
  private start(){
    if(!this.actor?.ready||this.phase==='fight'||this.help)return;
    const person=personById.get(this.id)!;
    if(this.phase==='result'){
      this.foe!.dispose();this.foe=new DuelOpponent(this.stage!,this.actor,person,this.element);
    }
    this.actor.reset();
    this.actor.mode='play';this.actor.inputLock=false;
    const foe=this.foe!;
    foe.target.position=[0,0,-2.5];
    foe.target.health=foe.target.maxHealth=duelHealth;foe.target.name=person.name;
    this.actor.battleAim={target:foe.target,hard:false,duel:true,denied:s=>this.toast(s)};
    this.seq=this.host.beginMatch(this.id);this.phase='fight';this.notice='';this.clearInput();this.paintPanel();
  }
  private settle(won:boolean){
    if(this.phase!=='fight'||this.seq===null)return;
    this.phase='result';
    const n=this.host.finishMatch(this.id,this.seq,won);this.seq=null;
    this.result=won?'切磋胜利 · 贝壳 +'+n:'切磋落败 · 贝壳 +0';
    this.clearInput();this.actor!.mode='paused';this.foe!.model.pose('bow',this.time);
    this.paintPanel();
  }
  toggleHelp(){
    if(!this.pane)return;
    this.help=!this.help;
    if(this.help){this.actor?.keys.clear();this.thumbKeys.clear();this.actor?.releaseUltimate();this.actor?.combatImpact?.clear();}
    if(this.actor)this.actor.mode=this.phase==='fight'&&!this.help?'play':'paused';
    this.paintPanel();
  }
  private paintPanel(){
    const person=personById.get(this.id)!;
    const card=this.card!,el=elements[this.element],kit=SKILL_KITS[this.element];
    const inFight=this.phase==='fight'&&!this.help;
    this.bar!.hidden=this.actions!.hidden=!inFight;this.note!.hidden=!inFight;
    this.hud?.update(inFight,{current:this.foe!.player.health,max:duelHealth});
    card.hidden=inFight;if(inFight)return;
    card.replaceChildren();
    const title=document.createElement('h2'),sub=document.createElement('p');card.append(title,sub);
    if(this.help){
      title.textContent='切磋帮助';
      sub.textContent='点击场地或「普攻」打四段连击。水、火、暗可留在中距离瞄准对手，定点招式出手后敌人可以躲开。风、雷、物用 WASD 或左摇杆接近到约三米，再连续点按扑向对手。数字 1–6 或元素按钮切换属性，下次普攻从新属性第一段起手。E、R 蓄能，Q 满能量时施放。按住 G 并点击场地可发射分身，X 收回。';
      const tip=document.createElement('p');tip.textContent='看见对方的起手或地面提示圈，先侧移，再趁空当反击。水 Q 可在前方区域短暂停住对手，物 Q 用鼠标或手指划线。任一方生命归零结束；每个胜局获得 8 贝壳，退出后回到邀约地点。';
      card.append(tip,button('回到现场',()=>this.toggleHelp()));return;
    }
    if(this.phase==='result'){
      title.textContent=this.result;sub.textContent=person.name+' · '+el.name+'系　｜　可在原地再切磋一场。';
      card.append(button('再来一场',()=>this.start()),button('结束切磋',()=>this.stop()));
    }else{
      title.textContent='与'+person.name+'切磋';
      sub.textContent=el.icon+' '+el.name+'系　·　双方生命 '+duelHealth+'　·　胜利 +8 贝壳';
      const moves=document.createElement('p');moves.textContent='对方招式　'+[kit.E.name,kit.R.name,kit.Q.name].join(' · ');
      const begin=button(this.actor?.ready?'开始切磋':'等候史莱姆入场…',()=>this.start());begin.dataset.duelStart='';begin.disabled=!this.actor?.ready;
      card.append(moves,begin,button('取消邀约',()=>this.stop()));
    }
    card.append(button('F1 帮助',()=>this.toggleHelp()));
  }
  private bindInput(){
    const signal=this.bindings!.signal,actor=this.actor!,canvas=this.stage!.renderer.domElement;
    const controls=this.actions=document.createElement('div');controls.className='duel-controls';this.pane!.append(controls);
    const pad=document.createElement('div');pad.className='duel-stick';pad.setAttribute('aria-label','移动摇杆');pad.append(document.createElement('i'));controls.append(pad);
    let thumb:number|undefined;
    const stick=(e:PointerEvent)=>{
      if(e.pointerId!==thumb)return;
      const b=pad.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;
      for(const code of this.thumbKeys)actor.keys.delete(code);this.thumbKeys.clear();
      if(Math.abs(x)>.10)this.thumbKeys.add(x<0?'KeyA':'KeyD');
      if(Math.abs(y)>.10)this.thumbKeys.add(y<0?'KeyW':'KeyS');
      for(const code of this.thumbKeys)actor.keys.add(code);
      pad.firstElementChild!.setAttribute('style','transform:translate('+clampStick(x)+'px,'+clampStick(y)+'px)');
    };
    pad.onpointerdown=e=>{if(thumb!==undefined)return;thumb=e.pointerId;pad.setPointerCapture(thumb);stick(e);};pad.onpointermove=stick;
    pad.onlostpointercapture=()=>{thumb=undefined;for(const key of this.thumbKeys)actor.keys.delete(key);this.thumbKeys.clear();pad.firstElementChild!.removeAttribute('style');};
    const primary=button('普攻',()=>{if(!actor.inputLock)actor.attack();}),jump=button('跳跃',()=>{if(!actor.inputLock)actor.jump();}),cluster=document.createElement('div');
    cluster.className='duel-moves';cluster.append(primary,jump);controls.append(cluster);
    const key=(e:KeyboardEvent)=>{
      if(!this.active)return;
      e.stopImmediatePropagation();
      if(e.code==='Tab')return;
      if(['Space','F1','Escape','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault();
      const down=e.type==='keydown';
      if(down&&!e.repeat&&e.code==='F1'){this.toggleHelp();return;}
      if(down&&!e.repeat&&e.code==='Escape'){
        if(actor.magic?.cutting)actor.magic.cut('cancel',0,0);
        else if(this.help||this.phase==='fight')this.toggleHelp();else this.stop();return;
      }
      if(!down)actor.keys.delete(e.code);
      if(this.phase!=='fight'||this.help)return;
      if(!down){if(e.code==='KeyQ')actor.releaseUltimate();return;}
      if(actor.inputLock)return;
      actor.keys.add(e.code);if(e.repeat)return;
      const selected=elementForKey(e.code);if(selected!==undefined)actor.setElement(selected);
      if(e.code==='Space')actor.jump();
      if(e.code==='KeyE'||e.code==='KeyR')actor.castSkill(e.code==='KeyE'?'E':'R');
      if(e.code==='KeyQ')actor.pressUltimate();
    };
    window.addEventListener('keydown',key,{capture:true,signal});window.addEventListener('keyup',key,{capture:true,signal});
    const pause=()=>{if(this.phase==='fight'&&!this.help)this.toggleHelp();};
    window.addEventListener('blur',pause,{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();},{signal});
    let drag:{id:number;x:number;y:number;startX:number;startY:number;cut:boolean;attack:boolean}|undefined;
    const point=(e:PointerEvent):[number,number]=>{
      const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2];
    };
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onpointerdown=e=>{
      if(drag||this.phase!=='fight'||this.help||actor.inputLock)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,cut:!!actor.magic?.cutting,attack:e.button===0};
      canvas.setPointerCapture(e.pointerId);
      if(drag.cut){actor.magic!.cut('start',...point(e));return;}
      if(e.button===0&&e.pointerType==='mouse'){actor.beginPrimary(e.pointerId);drag.attack=false;}
    };
    canvas.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(drag.cut)actor.magic?.cut('move',...point(e));
      else{actor.yaw-=(e.clientX-drag.x)*.005;actor.pitch=Math.min(1.05,Math.max(-.22,actor.pitch+(e.clientY-drag.y)*.003));}
      drag.x=e.clientX;drag.y=e.clientY;
    };
    canvas.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(drag.cut)actor.magic?.cut('end',...point(e));
      else if(drag.attack&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<12&&!actor.inputLock)actor.beginPrimary(e.pointerId);
      actor.endPrimary(e.pointerId);drag=undefined;
    };
    canvas.onlostpointercapture=()=>{if(drag?.cut)actor.magic?.cut('cancel',0,0);drag=undefined;};
  }
  update(rawDt:number){
    if(!this.active||!this.actor||!this.foe||!this.stage)return;
    const a=this.actor,f=this.foe,dt=Math.min(rawDt,.05);
    if(!this.help){
      this.time+=dt;
      if(this.phase==='fight'){
        a.update(this.time,dt);
        const health=f.player.health;
        if(f.target.health>0)f.step(dt);
        if(f.player.health<health)a.combatImpact?.hit('contact',this.element,[a.position[0],a.position[1]+.52,a.position[2]]);
        if(f.target.health<=0||f.player.health<=0)this.settle(f.target.health<=0);
      }else if(this.phase==='intro'){
        a.update(this.time,dt);f.model.pose('idle',this.time);
        const b=this.card!.querySelector<HTMLButtonElement>('[data-duel-start]');
        if(a.ready&&b?.disabled){b.disabled=false;b.textContent='开始切磋';}
      }
    }
    if(this.phase==='fight'&&!this.help){
      this.hud?.update(true,{current:f.player.health,max:duelHealth});
      const hp=Math.ceil(f.target.health),label=personById.get(this.id)!.name+' · '+elements[this.element].name+'系';
      const board=label+hp;
      if(this.lastBoard!==board){
        this.bar!.querySelector('strong')!.textContent=label;
        this.bar!.querySelector('span')!.textContent=' '+hp+' / '+duelHealth;
        this.bar!.querySelector('progress')!.value=hp;this.lastBoard=board;
      }
      const line=this.time<this.noticeUntil?this.notice:'对方招式 · '+f.action;
      if(this.note!.textContent!==line)this.note!.textContent=line;
    }
    a.renderCombat(()=>this.stage!.render(a,this.time));
  }
  stop(){
    if(!this.pane)return;
    if(this.seq!==null){this.host.finishMatch(this.id,this.seq,false);this.seq=null;}
    this.bindings?.abort();this.hud?.dispose();this.foe?.dispose();this.actor?.dispose();this.stage?.dispose();
    this.pane.remove();document.body.classList.remove('history-dueling');this.pane=undefined;
    this.foe=undefined;this.actor=undefined;this.stage=undefined;this.hud=undefined;this.bindings=undefined;
    this.bar=undefined;this.card=undefined;this.note=undefined;this.actions=undefined;
    const s=this.host.slime;s.inputLock=this.wasLocked;s.keys.clear();s.mode=this.originalMode;s.setMenuPointer('duel',false);
  }
}
function clampStick(x:number){return Math.round(Math.min(.34,Math.max(-.34,x))*56);}
