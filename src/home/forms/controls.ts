import {bindVital} from '../../ui/vital';
import {drawOutfit,type Editor} from './outfit';
import {nativeNames,rewards,type Kit,type Profile,type Slot} from './loadout';
import {formBonus,tierBonus,type FormJournal} from './journal';
import {profiles} from './element-profiles';
import {ELEMENT_ORDER,elements} from '../../slime/elements';
import {deckFor,tiers,type Tier} from './repertoire';
import {moveFor} from './moves';
import {equippedArt,paint,feedback,jumpFeedback,releaseInputs,type ActionState} from '../../ui/ink-feedback';
import {setAction} from '../../ui/action-art';
import {L,locale,tx} from '../../i18n/locale';
import {islandFormsGuide} from './controls-guide';
import {UltimateScreen,type UltimateCast} from './ultimate-screen';
import './controls.css';

function showZh(el: HTMLElement, zh: string) {
  const lang=locale();
  if(el.dataset.zh===zh&&el.lang===lang)return;
  el.lang=lang;
  el.dataset.zh=zh;
  // Translate the name and the numeric suffix independently, including live HP updates.
  const suffix=zh.match(/\s+[0-9][0-9. /s]*$/)?.[0]??'';
  const name=zh.slice(0,zh.length-suffix.length);
  el.textContent=(name.includes(' · ')&&tx(name)===name?name.split(' · ').map(s=>tx(s)).join(' · '):tx(name))+suffix;
}

export type FighterId='phoebe'|'guardian'|'florolo';
export type FormId='slime'|FighterId;
export type FormAction='light'|'heavy'|'dodge'|'E'|'R'|'Q';
export interface FormHud {
  swimming?:boolean;
  dash?:ActionState;jump?:Parameters<typeof jumpFeedback>[1];
  owners?:Partial<Record<Slot,FighterId>>;durations?:Partial<Record<Slot,number>>;
  switchCd?:number;lives?:readonly number[];element?:number;cast?:string;tier?:Tier;
  fighting:boolean;opponent?:FighterId;
  health?:number;maxHealth?:number;foeHealth?:number;foeMaxHealth?:number;
  foeGuard?:number;foeBroken?:number;
  labels?:Partial<Record<FormAction,string>>;cooldowns?:Partial<Record<FormAction,number>>;resource?:string;
}
interface ControlHost {
  skip():void;
  book():FormJournal;profile():Profile;nativeName:(el:number,slot:Slot)=>string;
  save:(kits:Partial<Record<Profile,Kit>>)=>boolean;quick():void;dash():void;
  canvas:HTMLCanvasElement;
  enabled():boolean;form():FormId;
  choose(id:FormId):void;action(action:FormAction):void;pointerMenu(on:boolean):void;
  clearMovement():void;look():void;jump():void;jumpHold?:(held:boolean)=>void;walk(x:number,forward:number):void;
  element(id:number):void;preview(id:FighterId):void;start(id:FighterId,tier:Tier):void;yield():void;retry(id:FighterId):void;dismiss():void;
}

const order:FormId[]=['slime','phoebe','guardian','florolo'];
const names:Record<FormId,string>={slime:'史莱姆',phoebe:'湫比',guardian:'妮儿',florolo:'糯糯'};
const titles:Record<FormId,string>={slime:'凝露本体',phoebe:'折光剑士',guardian:'守钟者',florolo:'花谱指挥'};
const read:Record<FighterId,string>={
  phoebe:'她的剑光会折返。躲过第一段突进，等回斩掠过再靠近。',
  guardian:'绕开正面钟盾，抓住破盾后的空当。地上亮起落钟印时先移出光圈。',
  florolo:'她会在你的落脚处奏响花谱。第一拍后继续走出花阵，避开返奏第二拍的回血。',
};
const actions:FormAction[]=['light','dodge','E','R','Q'];
const keys:Record<FormAction,string>={light:'左键',heavy:'K',dodge:'右键',E:'E',R:'R',Q:'Q'};
const skills:Record<FighterId, Record<FormAction,string>>={
  phoebe:{light:'连斩',heavy:'重斩',dodge:'疾闪',...nativeNames.phoebe},
  guardian:{light:'鸣金弹',heavy:'分光铃',dodge:'疾闪',...nativeNames.guardian},
  florolo:{light:'奏音',heavy:'和弦',dodge:'花渡',...nativeNames.florolo},
};
const keyActions:Record<string,FormAction|undefined>={KeyK:'heavy',KeyE:'E',KeyR:'R',KeyQ:'Q'};
const directions:Record<string, FormId|undefined>={ArrowUp:'slime',ArrowRight:'phoebe',ArrowDown:'guardian',ArrowLeft:'florolo'};
type Panel={kind:'invite';id:FighterId;reward:boolean}|{kind:'result';id:FighterId;won:boolean;message:string}|{kind:'pause'};

function button(label:string,click:()=>void){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b;
}
function node<K extends keyof HTMLElementTagNameMap>(tag:K,className:string,text?:string){
  const el=document.createElement(tag);el.className=className;if(text)el.textContent=text;return el;
}
function stop(e:Event){e.preventDefault();e.stopImmediatePropagation();}
function portrait(id:FormId){
  if(id==='slime'){
    const painted=node('span','form-droplet');painted.setAttribute('aria-hidden','true');return painted;
  }
  const img=node('img','form-portrait');img.src='./forms/pick-'+id+'.webp';img.alt='';img.draggable=false;return img;
}

export class FormControls {
  private scene=node('div','duel-scene');
  startScene(id:FighterId,won:boolean){
    this.finishWheel(false);
    const caption=node('div','duel-caption');
    caption.append(node('small','',tx(won?names[this.host.form()]:titles[id])),node('strong','',tx(won?'挑战胜利':names[id])));
    const help=button(tx(L('F1 帮助','F1 Help')),()=>this.openHelp());
    const skip=button(tx(L('跳过','Skip'))+'  »',()=>this.host.skip());
    this.scene.replaceChildren(caption,help,skip);
    this.scene.dataset.fighter=id;
    this.sceneFrame(0);
    const host=this.destination?document.getElementById('star-trip'):null;
    (host??document.body).append(this.scene);
    this.pointer();
  }
  sceneFrame(weight:number){this.scene.style.setProperty('--beat',weight.toFixed(3));}
  endScene(){this.scene.remove();this.pointer();}
  private readonly ultimateScreen:UltimateScreen;
  private readonly root=node('div','form-controls');
  private readonly launcher=button('幻形',()=>{});
  private readonly dock=node('section','form-dock');
  private readonly resource=node('span','form-resource');
  private readonly board=node('section','form-board');
  private tier:Tier='normal';
  private readonly cast=node('strong','form-cast');
  private readonly party=node('div','form-party');
  private readonly members=ELEMENT_ORDER.map((id,i)=>{
    const b=button('',()=>this.destination?this.destination.element(id):this.host.element(id));
    b.dataset.member=String(id);b.style.setProperty('--tint',elements[id].rim);
    b.title=(i+1)+' · '+elements[id].name+'系 · '+profiles[id].role;
    const face=node('span','form-member-face'),key=node('kbd','',String(i+1));
    face.style.backgroundPosition=(i%3)*50+'% '+Math.floor(i/3)*100+'%';
    const bar=node('span','form-member-bar'),fill=node('i','');
    bar.append(fill);b.append(face,key,bar);this.party.append(b);
    return {b,fill};
  });
  private readonly playerVital=node('div','form-vital form-vital-player');
  private readonly enemyVital=node('div','form-vital form-vital-enemy');
  private readonly playerBar=node('progress','form-health');
  private readonly enemyBar=node('progress','form-health');
  private readonly playerName=node('strong','');
  private readonly enemyName=node('strong','');
  private readonly guardRow=node('div','form-guard');
  private readonly guardName=node('span','');
  private readonly guardBar=node('progress','');
  private readonly pad=node('div','form-stick');
  private readonly thumb=node('i','');
  private readonly jump=button('跳跃',()=>{});
  private jumpPointer:number|null=null;
  private readonly wheel=node('div','form-wheel');
  private readonly disc=node('div','form-wheel-disc');
  private readonly wheelLabel=node('strong','');
  private readonly wheelHint=node('span','');
  private readonly modal=node('dialog','form-dialog');
  private readonly abort=new AbortController();
  private readonly buttons=new Map<FormAction,HTMLButtonElement>();
  private readonly petals=new Map<FormId,HTMLButtonElement>();
  private hud:FormHud={fighting:false};
  private panel?:Panel;
  private help=false;
  private editor?:Editor;
  private equip=button('技能装配',()=>this.edit());
  private dash=button('闪避',()=>this.host.dash());
  private press?:{id:number;timer:number;heavy:boolean;at:number};
  private holdStart=0;
  private cancelPress(){
    clearTimeout(this.press?.timer);this.press=undefined;
  }
  private attackDown(e:PointerEvent){
    if(this.press)return;
    // 0ms immediate light attack on press; holding transitions smoothly into a heavy follow-up.
    if(this.canAct())this.host.action('light');
    const press={id:e.pointerId,timer:0,heavy:false,at:performance.now()};this.press=press;
    press.timer=window.setTimeout(()=>{
      press.heavy=true;if(this.canAct())this.host.action('heavy');
    },260);
  }
  private edit(){
    if(this.hud.fighting)return;
    this.editor={profile:this.host.profile(),slot:'E',draft:{}};
    this.drawPanel();
  }
  private touched?:{id:number;x:number;y:number};
  private stick:number|null=null;
  private hold=0;
  private tabHeld=false;
  private selection:FormId|null=null;
  private latched=false;
  private lastForm?:FormId;
  private lastHudPaint=0;
  private displayState=-1;
  private pointerReleased=false;

  constructor(private host:ControlHost){
    this.ultimateScreen=new UltimateScreen(host.canvas);
    this.root.hidden=true;
    this.launcher.className='form-launch';setAction(this.launcher,'form','form','Tab','幻形轮盘');
    this.launcher.title='点击打开轮盘与技能装配，长按拖动换形';this.launcher.setAttribute('aria-label','幻形轮盘');
    const head=node('header','form-dock-title');head.append(this.resource);
    this.dock.setAttribute('aria-label','幻形招式');
    const row=node('div','form-skills');
    for(const action of actions){
      const b=button('',()=>{if(this.canAct())this.host.action(action);});b.dataset.formAction=action;
      if(action==='light'){
        b.title='轻点连击，长按重击';
        b.onpointerdown=e=>{if(e.button===0&&this.canAct()){e.preventDefault();b.setPointerCapture(e.pointerId);this.attackDown(e);}};
        b.onclick=e=>{if(e.detail===0&&this.canAct())this.host.action('light');};
        b.oncontextmenu=e=>e.preventDefault();
      }
      row.append(b);this.buttons.set(action,b);
    }
    this.dock.append(head,row);
    this.playerBar.setAttribute('aria-label','玩家生命');this.enemyBar.setAttribute('aria-label','对手生命');
    this.party.setAttribute('role','group');this.party.setAttribute('aria-label','六系接力');
    this.party.hidden=true;
    this.playerVital.append(this.playerName,this.playerBar);this.enemyVital.append(this.cast,this.enemyName,this.enemyBar);
    this.enemyVital.hidden=true;
    this.guardBar.max=100;this.guardBar.setAttribute('aria-label','对手钟盾架势');
    this.guardRow.append(this.guardName,this.guardBar);this.enemyVital.append(this.guardRow);this.guardRow.hidden=true;
    const fightHelp=button('F1 帮助',()=>this.openHelp()),fightMenu=button('挑战菜单',()=>this.openPause());
    this.board.append(fightHelp,fightMenu);
    this.pad.append(this.thumb);this.pad.setAttribute('aria-label','移动摇杆');this.jump.className='form-jump';
    this.wheel.setAttribute('role','dialog');this.wheel.setAttribute('aria-label','选择幻形');this.wheel.hidden=true;
    this.disc.append(node('i','form-wheel-ring'));
    const center=button('',()=>this.finishWheel(false));center.className='form-wheel-center';center.setAttribute('aria-label','取消幻形');
    center.onpointerenter=()=>{if(!this.touched)this.select(null);};
    center.append(node('small','','幻形'),this.wheelLabel);
    this.disc.append(center);
    for(const id of order){
      const petal=button('',()=>{if(this.latched){this.select(id);this.finishWheel(true);}});
      petal.dataset.form=id;petal.append(node('i','form-medallion'),node('b','',names[id]));
      const caption=node('small','form-state');petal.append(caption);
      petal.onpointerenter=()=>{if(!this.touched)this.select(id);};
      this.disc.append(petal);this.petals.set(id,petal);
    }
    const foot=node('div','form-wheel-foot');foot.append(this.wheelHint);
    this.equip.className='form-equip';
    this.equip.onpointerdown=e=>{e.preventDefault();this.edit();};
    this.dash.className='form-jump form-dash';
    setAction(this.dash,'dodge','dodge','RMB','闪避');
    setAction(this.jump,'jump','jump','Space','跳跃');
    this.root.append(this.dash);
    this.wheel.append(this.disc,this.equip,foot);this.modal.setAttribute('aria-label','岛上挑战');
    this.root.append(this.launcher,this.dock,this.board,this.party,this.playerVital,this.enemyVital,this.pad,this.jump,this.wheel);
    document.body.append(this.root,this.modal);this.bind();
  }
  get wheelOpen(){return !this.wheel.hidden;}
  updateUltimate(cast:UltimateCast|null){this.ultimateScreen.update(cast);}
  get paused(){return !!this.panel||!!this.editor||this.help;}
  get modalOpen(){return this.wheelOpen||this.paused;}
  private canAct(){return this.host.enabled()&&!this.modalOpen&&this.host.form()!=='slime';}
  private pointer(){
    const release=this.modalOpen||this.scene.isConnected;
    if(release===this.pointerReleased)return;
    this.pointerReleased=release;
    if(release){releaseInputs();this.cancelPress();this.host.clearMovement();this.endStick();}
    this.host.pointerMenu(release);
  }
  private bind(){
    const opt={capture:true,signal:this.abort.signal};
    window.addEventListener('keydown',e=>this.key(e),opt);
    window.addEventListener('keyup',e=>{
      if(e.code==='Tab'&&this.tabHeld){stop(e);const quick=!this.wheelOpen;this.finishWheel(true);if(quick&&this.host.enabled())this.host.quick();}
      else if(this.modalOpen)e.stopImmediatePropagation();
      else if(this.canAct()&&keyActions[e.code])stop(e);
    },opt);
    window.addEventListener('blur',()=>{this.cancelPress();this.finishWheel(false);this.endStick();if(this.jumpPointer!==null){this.jumpPointer=null;this.host.jumpHold?.(false);}},{signal:this.abort.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.cancelPress();this.finishWheel(false);this.endStick();if(this.jumpPointer!==null){this.jumpPointer=null;this.host.jumpHold?.(false);}}},{signal:this.abort.signal});
    window.addEventListener('pointerdown',e=>{
      if(e.target!==this.host.canvas||!this.canAct()||e.pointerType==='touch'||e.button!==0&&e.button!==2)return;
      stop(e);this.host.look();if(e.button===0)this.attackDown(e);else{this.cancelPress();this.host.action('dodge');}
    },opt);
    window.addEventListener('click',e=>{
      if(this.hud.fighting&&(e.target as Element|null)?.closest('#game-ui [data-act="guide"]')){stop(e);this.openHelp();}
    },opt);
    this.launcher.onpointerdown=e=>{
      if(e.button!==0||this.touched||this.modalOpen||!this.host.enabled())return;
      e.preventDefault();this.touched={id:e.pointerId,x:e.clientX,y:e.clientY};
      this.launcher.setPointerCapture(e.pointerId);this.beginHold();
    };
    this.launcher.onclick=e=>{if(e.detail===0&&this.host.enabled()&&!this.modalOpen){this.latched=true;this.openWheel();}};
    this.launcher.oncontextmenu=e=>e.preventDefault();
    this.launcher.onlostpointercapture=e=>{if(this.touched?.id===e.pointerId)this.finishWheel(false);};
    window.addEventListener('pointermove',e=>{
      if(!this.wheelOpen)return;
      if(this.touched){
        if(this.touched.id===e.pointerId)this.pickByVector(e.clientX-this.touched.x,e.clientY-this.touched.y,17);
      }else{
        const b=this.disc.getBoundingClientRect();
        this.pickByVector(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2,b.width*.14);
      }
    },opt);
    window.addEventListener('pointerup',e=>{
      if(this.press?.id===e.pointerId){
        this.cancelPress();
      }
      if(e.pointerId!==this.touched?.id)return;
      stop(e);
      const tap=!this.wheelOpen;this.finishWheel(true);
      if(tap){this.latched=true;this.openWheel();}
    },opt);
    window.addEventListener('pointercancel',e=>{if(e.pointerId===this.press?.id)this.cancelPress();if(e.pointerId===this.touched?.id)this.finishWheel(false);},opt);
    this.pad.onpointerdown=e=>{
      if(this.stick!==null||this.modalOpen||(!this.destination&&!this.host.enabled()))return;
      e.preventDefault();this.stick=e.pointerId;this.pad.setPointerCapture(e.pointerId);this.dragStick(e);
    };
    this.pad.onpointermove=e=>{if(e.pointerId===this.stick)this.dragStick(e);};
    this.pad.onpointerup=this.pad.onpointercancel=this.pad.onlostpointercapture=e=>{if(e.pointerId===this.stick)this.endStick();};
    const endJump=(e:PointerEvent)=>{
      if(e.pointerId!==this.jumpPointer)return;
      this.jumpPointer=null;
      this.host.jumpHold?.(false);
    };
    this.jump.onpointerdown=e=>{
      if(e.button!==0||this.jumpPointer!==null||this.modalOpen||!this.host.enabled())return;
      e.preventDefault();this.jumpPointer=e.pointerId;this.jump.setPointerCapture(e.pointerId);
      if(this.host.jumpHold)this.host.jumpHold(true);
      else this.host.jump();
    };
    this.jump.onpointerup=this.jump.onpointercancel=this.jump.onlostpointercapture=endJump;
    this.jump.onclick=e=>{if(e.detail===0&&this.host.enabled()&&!this.modalOpen)this.host.jump();};
    this.jump.oncontextmenu=e=>e.preventDefault();
    this.modal.oncancel=e=>{e.preventDefault();this.back();};
  }
  planetKey(e:KeyboardEvent,on:boolean){
    if(on)this.key(e);
    else if(e.code==='Tab'&&this.tabHeld){const quick=!this.wheelOpen;this.finishWheel(true);if(quick&&this.host.enabled())this.host.quick()}
  }
  hideForTrip(on:boolean){this.root.style.display=on?'none':'';this.displayState=-1}
  private key(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(this.wheelOpen){
      stop(e);
      if(e.code==='Escape'||e.code==='Tab'&&this.latched)this.finishWheel(false);
      else if(e.code==='KeyE'&&!this.hud.fighting)this.edit();
      else if(directions[e.code])this.select(directions[e.code]!);
      else if(e.code==='Enter'&&this.latched)this.finishWheel(true);
      return;
    }
    if(this.paused){
      // Keep native dialog focus traversal, scrolling and button activation.
      e.stopImmediatePropagation();
      if(!e.repeat&&e.code==='F1'){e.preventDefault();this.openHelp();}
      if(!e.repeat&&e.code==='Escape'){e.preventDefault();this.back();}
      return;
    }
    if(this.scene.isConnected){
      if(e.code==='Tab'||e.code==='Enter')return;
      stop(e);
      if(!e.repeat&&e.code==='F1')this.openHelp();
      if(!e.repeat&&(e.code==='Space'||e.code==='Escape'))this.host.skip();
      return;
    }
    if(!this.host.enabled()||(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable="true"],dialog[open]')))return;
    if(e.code==='Tab'){
      stop(e);if(!e.repeat&&!this.tabHeld){this.tabHeld=true;this.beginHold();}return;
    }
    if(this.hud.fighting){
      if(/^Digit[1-6]$/.test(e.code)){
        stop(e);if(!e.repeat)this.host.element(ELEMENT_ORDER[Number(e.code.at(-1))-1]);return;
      }
      if(e.code==='F1'||e.code==='Escape'){
        stop(e);if(!e.repeat){if(e.code==='F1')this.openHelp();else this.openPause();}return;
      }
      if(['KeyM','KeyV','KeyB','KeyF','KeyJ','KeyT','Digit8','F2'].includes(e.code)){stop(e);return;}
    }
    if(this.host.form()==='slime')return;
    const action=keyActions[e.code];
    if(action){stop(e);if(!e.repeat)this.host.action(action);return;}
    if(/^(Digit|Numpad)[1-6]$/.test(e.code)||['KeyG','KeyX','KeyC'].includes(e.code))stop(e);
  }
  private beginHold(){
    clearTimeout(this.hold);
    this.holdStart=performance.now();
    this.hold=window.setTimeout(()=>{this.hold=0;if(this.host.enabled()&&!this.paused)this.openWheel();},250);
  }
  showWheel(){this.latched=true;this.openWheel();}
  private openWheel(){
    if(this.wheelOpen)return;
    this.root.hidden=false;
    for(const [id,petal] of this.petals){
      if(!petal.querySelector('.form-medallion')!.childElementCount)petal.firstElementChild!.append(portrait(id));
      const bonus=id==='slime'?0:formBonus(this.host.book(),id);
      petal.querySelector('.form-state')!.textContent=this.host.form()===id?'当前形态':bonus?'生命与伤害 +'+bonus+'%':'';
    }
    this.equip.hidden=this.hud.fighting;this.equip.textContent=this.tabHeld?'技能装配 · E':'技能装配';
    this.wheel.hidden=false;this.wheel.classList.toggle('touch-drag',!!this.touched);
    this.select(null,true);this.pointer();
  }
  private pickByVector(x:number,y:number,dead:number){
    if(Math.hypot(x,y)<dead){this.select(null);return;}
    this.select(Math.abs(x)>Math.abs(y)?x>0?'phoebe':'florolo':y>0?'guardian':'slime');
  }
  private select(id:FormId|null,force=false){
    if(this.selection===id&&!force)return;
    this.selection=id;
    for(const [choice,b] of this.petals){b.setAttribute('aria-pressed',String(choice===id));}
    this.wheelLabel.textContent=id?names[id]:'选择形态';
    if(!id){this.wheelHint.textContent=this.touched?'朝头像拖动，回到起点可取消':'指向头像或按方向键，回到中心可取消';return;}
    if(id==='slime'){this.wheelHint.textContent='史莱姆本体 · 六属性与凝露术';return;}
    const bonus=formBonus(this.host.book(),id);
    this.wheelHint.textContent=titles[id]+' · '+(bonus?'生命与伤害 +'+bonus+'%':skills[id].R);
  }
  private finishWheel(confirm:boolean){
    clearTimeout(this.hold);this.hold=0;this.tabHeld=false;
    const wasOpen=this.wheelOpen,id=this.selection,pointerId=this.touched?.id;
    this.touched=undefined;this.latched=false;this.selection=null;this.wheel.hidden=true;
    if(pointerId!==undefined&&this.launcher.hasPointerCapture(pointerId))this.launcher.releasePointerCapture(pointerId);
    if(wasOpen){
      this.pointer();
      if(confirm&&id&&this.host.enabled())this.host.choose(id);
    }
  }
  private destination?:{walk:(x:number,z:number)=>void;element:(id:number)=>void};
  private flatten=button('摊开',()=>{});
  travelWater(wet:boolean){
    setAction(this.flatten,'flat',wet?'dive':'flat','C',wet?'下潜':'摊开');
    setAction(this.jump,'jump',wet?'rise':'jump','Space',wet?'上浮':'跳跃');
  }
  travel(host:typeof this.destination|null){
    this.endStick();this.destination=host??undefined;this.displayState=-1;
    this.travelWater(false);
    this.flatten.remove();
    if(!host)return;
    this.root.hidden=this.party.hidden=this.pad.hidden=this.jump.hidden=this.dash.hidden=false;
    this.dock.hidden=true;this.flatten.className='form-jump planet-flatten mist-action';this.flatten.dataset.travelHold='KeyC';this.root.append(this.flatten);
  }
  travelElement(id:number){
    this.members.forEach(({b},i)=>{b.disabled=false;b.setAttribute('aria-pressed',String(ELEMENT_ORDER[i]===id))});
  }
  private dragStick(e:PointerEvent){
    const r=this.pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.42),y=(e.clientY-r.top-r.height/2)/(r.height*.42);
    const scale=Math.max(1,Math.hypot(x,y));
    this.thumb.style.transform='translate('+Math.round(x/scale*19)+'px,'+Math.round(y/scale*19)+'px)';
    (this.destination??this.host).walk(x/scale,-y/scale);
  }
  private endStick(){
    if(this.stick===null)return;
    const id=this.stick;this.stick=null;if(this.pad.hasPointerCapture(id))this.pad.releasePointerCapture(id);
    this.thumb.style.transform='';(this.destination??this.host).walk(0,0);
  }
  /** Coordinates are in the full-screen game viewport. A missing projection hides the nameplate. */
  positionOpponent(x?:number,y?:number){
    const hidden=x===undefined||y===undefined||this.root.hidden||this.board.hidden||this.modalOpen;
    if(this.enemyVital.hidden!==hidden)this.enemyVital.hidden=hidden;
    if(!hidden){
      this.enemyVital.style.left=x+'%';
      this.enemyVital.style.top=y+'%';
    }
  }
  update(state:FormHud){
    const lifeChanged=this.hud.element!==state.element||this.hud.fighting!==state.fighting||
      this.hud.health!==state.health||this.hud.maxHealth!==state.maxHealth||this.hud.foeHealth!==state.foeHealth;
    this.hud=state;
    const available=this.host.enabled(),form=this.host.form(),human=form!=='slime';
    const exploring=available||(!human&&!!state.swimming);
    if(!available&&!this.paused){this.cancelPress();if(this.wheelOpen||this.hold)this.finishWheel(false);this.endStick();}
    const display=16*Number(exploring)+Number(available)+2*Number(human)+4*Number(state.fighting)+8*Number(this.modalOpen);
    if(display!==this.displayState){
      if(this.displayState!==-1)releaseInputs();
      this.displayState=display;this.root.hidden=!exploring&&!this.modalOpen;
      this.launcher.hidden=!available;
      document.body.classList.toggle('island-form-active',available&&human);
      document.body.classList.toggle('island-form-fighting',available&&state.fighting);
      this.dock.hidden=!human||this.modalOpen;this.board.hidden=!state.fighting||this.modalOpen;
      document.body.classList.toggle('island-form-exploring',exploring&&!human&&!state.fighting);
      this.party.hidden=!exploring||this.modalOpen||(human&&!state.fighting);
      this.playerVital.hidden=this.board.hidden;
      if(this.board.hidden)this.enemyVital.hidden=true;
      this.dash.hidden=!available||human||this.modalOpen;
      this.jump.hidden=!available||this.modalOpen;this.pad.hidden=!available||this.modalOpen;
    }
    if(this.root.hidden||this.modalOpen)return;
    const changed=form!==this.lastForm,now=performance.now();
    if(changed){this.cancelPress();releaseInputs();}
    feedback(this.launcher,{charge:this.hold?(now-this.holdStart)/250:0});
    if(state.jump)jumpFeedback(this.jump,state.jump);
    if(!human&&state.dash)feedback(this.dash,state.dash);
    if(!human&&!changed&&!lifeChanged&&now-this.lastHudPaint<50)return;
    this.lastForm=form;this.lastHudPaint=now;
    if(human){
      this.resource.parentElement!.hidden=!state.resource;
      showZh(this.resource,state.resource??'');
      for(const [action,b] of this.buttons){
        const slot=action==='E'||action==='R'||action==='Q'?action:undefined;
        const owner=slot?state.owners?.[slot]??form:form;
        const label=state.labels?.[action]??skills[form][action];
        const key=action==='light'?'LMB':action==='dodge'?'RMB':keys[action];
        setAction(b,action==='light'?'attack':action,action==='dodge'?'dodge':'attack',key,
          action==='light'?tx(label)+' · '+tx(L('按住重击','Hold for heavy strike')):label);
        paint(b,equippedArt(owner,action,label));
        const heavy=action==='light'&&this.press?.heavy;
        const seconds=state.cooldowns?.[heavy?'heavy':action]??0;
        const duration=slot?state.durations?.[slot]:action==='dodge'?moveFor(form,'dodge').cd:undefined;
        feedback(b,{cooldown:seconds,duration,charge:action==='light'&&this.press?(now-this.press.at)/320:0});
        b.disabled=seconds>.01&&action!=='light';
      }
    }
    const id=state.element??1;
    if(!this.party.hidden){
      this.members.forEach(({b,fill},i)=>{
        const el=ELEMENT_ORDER[i],hp=state.fighting?Math.ceil(state.lives?.[el]??0):profiles[el].hp;
        const fraction=hp/profiles[el].hp;
        const label=elements[el].name+'系 · '+(hp?'生命 '+Math.ceil(fraction*100)+'%':'已倒下');
        if(b.dataset.health!==String(hp)){
          b.dataset.health=String(hp);
          b.setAttribute('aria-label',label);fill.style.transform='scaleX('+fraction+')';
          b.classList.toggle('fallen',!hp);b.classList.toggle('critical',hp>0&&fraction<=.25);
        }
        const cooling=el!==id&&(state.switchCd??0)>0;
        b.disabled=!hp||cooling;
        b.classList.toggle('cooling',!!hp&&cooling);
        if(b.getAttribute('aria-pressed')!==String(el===id))b.setAttribute('aria-pressed',String(el===id));
      });
    }
    if(state.fighting){
      bindVital(this.playerVital,id,form);
      this.vital(this.playerName,this.playerBar,form==='slime'?elements[id].name+'系':names[form],state.health,state.maxHealth);
      const cue=tiers[state.tier??'normal'].label+(state.cast?' · '+state.cast:'');
      showZh(this.cast,cue);
      this.vital(this.enemyName,this.enemyBar,state.opponent?names[state.opponent]:'对手',state.foeHealth,state.foeMaxHealth);
      const shield=state.opponent==='guardian'&&state.foeGuard!==undefined;
      if(this.guardRow.hidden===shield)this.guardRow.hidden=!shield;
      if(shield){
        const broken=state.foeBroken??0,guard=Math.max(0,Math.ceil(state.foeGuard!));
        this.guardRow.classList.toggle('broken',broken>0);
        const label=broken>0?'破盾 · 可追击 '+broken.toFixed(1)+'s':'钟盾 '+guard;
        showZh(this.guardName,label);
        this.guardBar.value=guard;
      }
    }
  }
  private vital(label:HTMLElement,bar:HTMLProgressElement,name:string,hp?:number,max?:number){
    const caption=name+'　'+Math.ceil(Math.max(0,hp??0))+' / '+Math.ceil(max??0);
    showZh(label,caption);
    const limit=Math.max(1,max??1),value=Math.max(0,hp??0);
    bar.parentElement!.classList.toggle('critical',value<limit*.26);
    if(bar.max!==limit)bar.max=limit;if(bar.value!==value)bar.value=value;
  }
  invite(id:FighterId,rewardAvailable:boolean){this.panel={kind:'invite',id,reward:rewardAvailable};this.help=false;this.drawPanel();}
  result(id:FighterId,won:boolean,message:string){this.panel={kind:'result',id,won,message};this.help=false;this.drawPanel();}
  private openPause(){this.panel={kind:'pause'};this.drawPanel();}
  openHelp(){this.help=!this.help;this.drawPanel();}
  private back(){
    if(this.help){this.help=false;this.drawPanel();return;}
    if(this.editor){this.editor=undefined;this.drawPanel();return;}
    const dismiss=this.panel?.kind!=='pause';this.close();if(dismiss)this.host.dismiss();
  }
  private drawPanel(){
    this.finishWheel(false);
    if(!this.paused){this.close();return;}
    this.pointer();this.modal.replaceChildren();
    const head=node('header','form-dialog-head'),title=node('h2',''),body=node('section','form-dialog-body'),foot=node('footer','form-dialog-foot');
    const p=this.panel;
    this.modal.classList.toggle('duel-won',p?.kind==='result'&&p.won&&!this.help&&!this.editor);
    this.modal.classList.toggle('outfit',!!this.editor&&!this.help);
    if(this.help){
      title.textContent='寻访与幻形';
      body.append(node('p','',tx(L('水 Q 定住对手 2.5 秒，切元素也能攒 4 滴，时间到或再按水 Q 引爆。','Water Q stops a foe for 2.5 s. Build up to 4 drops across elements. Tap Water Q again to burst early.'))));
      for(const c of islandFormsGuide.cards){body.append(node('h3','',tx(c.title)),node('p','',tx(c.summary)));}
      foot.append(button('返回',()=>this.back()));
    }else if(this.editor){
      title.textContent='技能装配';
      drawOutfit(body,foot,this.editor,this.host.book(),this.host.nativeName,()=>{
        if(this.editor&&this.host.save(this.editor.draft))this.back();
      },()=>this.back());
    }else if(p?.kind==='pause'){
      title.textContent='挑战暂停';body.append(node('p','','继续与对手交手，或结束这次挑战回到岛上。'));
      foot.append(button('继续挑战',()=>this.close()),button('认输',()=>{this.close();this.host.yield();}));
    }else if(p){
      head.append(portrait(p.id));title.textContent=p.kind==='invite'?'与'+names[p.id]+'切磋':p.won?'挑战胜利':'挑战结束';
      if(p.kind==='invite'){
        const choices=node('div','form-tiers'),summary=node('h3',''),hint=node('p',''),grant=node('p','form-reward');
        const select=(tier:Tier)=>{
          this.tier=tier;
          for(const b of Array.from(choices.querySelectorAll('button')))b.setAttribute('aria-pressed',String(b.dataset.tier===tier));
          const moves=deckFor(p.id,tier);
          summary.textContent=tiers[tier].hp+' 生命 · '+(moves.length?moves.length+' 招轮换'+(tier==='hard'?'，穿插原招追击':''):titles[p.id]);
          hint.textContent=moves.length?moves.map(m=>m.name).join('、'):read[p.id];
          const gain=rewards(this.host.book(),p.id,tier);
          const current=formBonus(this.host.book(),p.id),next=tierBonus(tier);
          grant.textContent=names[p.id]+'幻形生命与伤害 '+(next>current?'+'+current+'% → +'+next+'%':'已达 +'+current+'%，重打不叠加')+
            (gain.length?'。获胜习得 '+gain.map(a=>a.name).join('、'):'。');
          if(moves.length)this.host.preview(p.id);
        };
        for(const tier of Object.keys(tiers) as Tier[]){
          const b=button(tiers[tier].label,()=>select(tier));b.dataset.tier=tier;choices.append(b);
        }
        select(this.tier);body.append(choices,summary,hint,grant,node('p','','六系各有专长和独立生命。按 1–6 或点左侧头像换系，倒下后自动接力。F1 可查看各系打法。'));
        body.append(node('p','form-reward',(p.reward?'今日首胜可得 15 贝壳。':'今日首胜奖励已领取。')));
        foot.append(button('开始挑战',()=>{this.close();this.host.start(p.id,this.tier);}),button('技能装配',()=>this.edit()),button('稍后再来',()=>this.back()));
      }else{
        body.append(node('p','',p.message));
        foot.append(button('回到岛上',()=>this.back()),button('技能装配',()=>this.edit()),button('再挑战一次',()=>{this.close();this.host.retry(p.id);}));
      }
    }
    head.append(title);
    if(!this.help)head.append(button('F1 帮助',()=>this.openHelp()));
    this.modal.append(head,body,foot);
    if(!this.modal.open)this.modal.showModal();
    foot.querySelector('button')?.focus({preventScroll:true});
  }
  close(){
    this.cancelPress();this.editor=undefined;this.help=false;this.panel=undefined;this.finishWheel(false);if(this.modal.open)this.modal.close();this.pointer();
  }
  dispose(){
    this.scene.remove();
    this.ultimateScreen.dispose();
    this.close();this.endStick();this.abort.abort();this.root.remove();this.modal.remove();
    document.body.classList.remove('island-form-active','island-form-fighting','island-form-exploring');
  }
}
