import type {Game} from '../game/game';
import {elementShortcut} from '../slime/elements';
import {setAction} from '../ui/action-art';
import {tx,L,onLocale} from '../i18n/locale';
import {keysFor,readPad,type PadMode} from './pad';
import '../ui/entry-input.css';

const focusable='button:not(:disabled),summary,a[href],input:not(:disabled),select:not(:disabled),[role=button]';
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
function sendKey(code:string,down:boolean){
  const key=code==='Space'?' ':code.startsWith('Key')?code.slice(3).toLowerCase():code.startsWith('Digit')?code.slice(5):code;
  const e=new KeyboardEvent(down?'keydown':'keyup',{code,key,bubbles:true,cancelable:true});
  document.body.dispatchEvent(e);
  return e.defaultPrevented;
}
function tap(code:string){
  const consumed=sendKey(code,true);
  sendKey(code,false);return consumed;
}
function menu(game:Game){
  const modal=Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
  if(modal)return modal;
  const layer=document.querySelector<HTMLElement>('#game-ui .layer-panel:not(:empty),#life-ui .dex:not(.hidden),#game-ui .quick-menu.open');
  if(layer)return layer;
  if(game.stars.active&&!game.stars.panel.hidden)return game.stars.panel;
  return null;
}
function closePanel(root:HTMLElement|null){
  if(tap('Escape')||!(root instanceof HTMLDialogElement)||!root.open)return;
  // The browser does not send dialog cancel for a programmatic Escape.
  if(root.dispatchEvent(new Event('cancel',{cancelable:true}))&&root.open)root.close();
}
function choices(root:ParentNode){
  return Array.from(root.querySelectorAll<HTMLElement>(focusable)).filter(el=>
    el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[inert]'));
}
function scrollAt(target:Element|null,delta:number){
  for(let n=target;n;n=n.parentElement){
    if(n.scrollHeight>n.clientHeight+2&&/auto|scroll/.test(getComputedStyle(n).overflowY)){
      n.scrollTop+=delta;return;
    }
  }
}

/** Read only the standard mapping, and route clicks to the existing UI.
 * No system mouse, OS keyboard or synthetic pointer lock is used. */
function bindPad(game:Game,canvas:HTMLCanvasElement) {
  if(typeof navigator.getGamepads!=='function')return;
  const cursor=document.createElement('i');
  cursor.className='island-pad-cursor';cursor.hidden=true;cursor.ariaHidden='true';
  document.body.append(cursor);
  let x=innerWidth/2,y=innerHeight/2,previous=new Set<number>(),keys=new Set<string>();
  let last=performance.now(),active=false,primary=false,index=-1;
  let oldMode:PadMode='walk';
  const actor=game.slime,stars=game.stars;
  function release(cancel=true){
    for(const code of keys)sendKey(code,false);
    keys.clear();
    if(primary){
      if(cancel)actor.cancelPrimary(-2);else actor.endPrimary(-2);
      primary=false;
    }
  }
  function stop(){
    if(!active)return;
    release();previous.clear();active=false;cursor.hidden=true;index=-1;
    document.body.removeAttribute('data-island-pad');
  }
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  window.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===index)stop()});
  window.addEventListener('keydown',e=>{if(e.isTrusted)stop()},true);
  window.addEventListener('pointerdown',e=>{if(e.isTrusted)stop()},true);
  function frame(now:number){
    requestAnimationFrame(frame);
    const dt=clamp((now-last)/1000,0,.055);last=now;
    if(document.hidden||!document.hasFocus()||game.state==='loading'){stop();return;}
    let pad:Gamepad|null|undefined;
    try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard'&&(index<0||p.index===index));}
    catch{stop();return;}
    if(!pad){stop();return;}
    const f=readPad(pad);
    if(!active&&!f.held.size&&!f.x&&!f.y&&!f.u&&!f.v)return;
    if(!active){active=true;index=pad.index;document.body.dataset.islandPad='';}
    const hit=(i:number)=>f.held.has(i)&&!previous.has(i);
    const root=menu(game);
    const builder=game.atlas.local?.builder.active?game.atlas.local.builder:game.builder;
    const mode:PadMode=root?'panel':builder.active?'build':game.state==='play'?'walk':'panel';
    if(mode!==oldMode){
      release();oldMode=mode;x=innerWidth*.5;y=innerHeight*.45;
    }
    cursor.hidden=mode==='walk';
    const next=keysFor(f,mode);
    for(const code of keys)if(!next.has(code))sendKey(code,false);
    for(const code of next)if(!keys.has(code))sendKey(code,true);
    keys=next;
    if(hit(9)||hit(1)&&mode!=='walk'){
      release();
      if(mode==='walk')tap('F2');else closePanel(root);
    }else if(mode==='walk'){
      if(hit(11))document.querySelector<HTMLButtonElement>('.ad-coach:not([hidden]) [data-entry-adopt]')?.click();
      else if(hit(8))tap('KeyB');
      else if(hit(13))tap('KeyV');
      else if(hit(12))tap('F1');
      else if(hit(4)||hit(5)){
        const n=elementShortcut(stars.field?.fight.actor.element??actor.element);
        tap('Digit'+((n-1+(hit(4)?5:1))%6+1));
      }
      if(stars.active){
        const [lo,hi]=stars.phase==='chart'?[-1.15,1.15]:stars.pitchBounds();
        if(f.u||f.v){stars.bearing=undefined;stars.yaw-=f.u*dt*2.7;stars.pitch=clamp(stars.pitch+f.v*dt*1.85,lo,hi);}
        if(hit(1)){
          if(stars.field?.fight.human)stars.field.fight.forms.combat.command('dodge');
          else stars.walker?.dash();
        }
        if(hit(7))stars.field?.fight.attack();
      }else{
        actor.turnWithStick(f.u,f.v,dt);
        const human=game.forms.combat.form!=='slime';
        if(hit(1)){
          if(human)game.forms.combat.command('dodge');else actor.startHomeDash();
        }
        if(hit(7)&&actor.magicInputAvailable){
          if(human)game.forms.combat.command('light');
          else {actor.beginPrimary(-2);primary=true;}
        }
        if(!f.held.has(7)&&primary){actor.endPrimary(-2);primary=false;}
      }
    }else{
      const parent=root instanceof HTMLDialogElement?root:document.body;
      if(cursor.parentElement!==parent)parent.append(cursor);
      const dx=(mode==='panel'?f.x:0)+f.u,dy=(mode==='panel'?f.y:0)+f.v;
      x=clamp(x+dx*dt*740,2,innerWidth-2);y=clamp(y+dy*dt*740,2,innerHeight-2);
      if(hit(12)||hit(13)||hit(14)||hit(15)){
        const items=choices(root??document.getElementById('build-ui')??document.body);
        const direction=hit(12)||hit(14)?-1:1;
        const current=items.indexOf(document.activeElement as HTMLElement);
        const selected=items[current===-1?0:(current+direction+items.length)%items.length];
        if(selected){
          selected.focus({preventScroll:true});selected.scrollIntoView({block:'nearest',inline:'nearest'});
          const r=selected.getBoundingClientRect();x=r.x+r.width/2;y=r.y+r.height/2;
        }
      }
      cursor.style.left=x+'px';cursor.style.top=y+'px';
      const target=document.elementFromPoint(x,y);
      const button=target?.closest<HTMLElement>(focusable);
      if(mode==='build'&&target===canvas)builder.gamepadAim(x,y,hit(0));
      else if(hit(0)&&button&&(!root||root.contains(button)))button.click();
      const scroll=mode==='build'?Number(f.held.has(7))-Number(f.held.has(6)):Number(f.held.has(5))-Number(f.held.has(4));
      if(scroll)scrollAt(target,dt*480*scroll);
    }
    previous=f.held;
  }
  requestAnimationFrame(frame);
}

export function installHarborInput(game:Game,canvas:HTMLCanvasElement){
  bindPad(game,canvas);
  if(!matchMedia('(pointer:coarse)').matches)return;
  const toggle=document.createElement('button');
  toggle.type='button';toggle.className='island-skill-toggle';toggle.hidden=true;
  toggle.dataset.i18nSkip='';
  // Keep touch controls inside the character HUD's own visibility and stacking
  // context. A button mounted on body can float above the journal for a frame.
  const hud=document.querySelector<HTMLElement>('#game-ui .hud .slime-hud');
  if(!hud)return;
  const flat=document.createElement('button');
  flat.type='button';flat.className='island-flat';flat.hidden=true;
  setAction(flat,'flat','flat','C','摊开');
  hud.append(toggle,flat);
  let held:number|undefined;
  const release=()=>{
    if(held===undefined)return;
    held=undefined;sendKey('KeyC',false);
  };
  flat.addEventListener('pointerdown',e=>{
    if(held!==undefined||e.button!==0)return;
    e.preventDefault();flat.setPointerCapture(e.pointerId);
    held=e.pointerId;sendKey('KeyC',true);
  });
  flat.onpointerup=flat.onpointercancel=flat.onlostpointercapture=e=>{if(e.pointerId===held)release()};
  flat.oncontextmenu=e=>e.preventDefault();
  window.addEventListener('blur',release);
  let expanded=false;
  function label(){
    const text=expanded?tx(L('收起','Hide')):tx(L('技能','Skills'));
    if(toggle.textContent!==text){
      toggle.textContent=text;
      toggle.setAttribute('aria-expanded',String(expanded));
    }
  }
  function sync(){
    const exploring=game.state==='play'&&!game.atlas.active&&!game.stars.active&&game.slime.magicInputAvailable&&
      !game.slime.hasCombatFocus()&&!game.forms.busy&&game.forms.combat.form==='slime'&&!game.wild.busy&&
      !game.sports.active&&!game.duel.active&&!game.forms.controls.wheelOpen&&
      !document.body.classList.contains('ui-immersive')&&!menu(game);
    const available=exploring&&!document.querySelector('.ad-coach:not([hidden])[data-step="spell"],.ad-light[data-hud-slot]');
    const flatten=exploring&&!game.slime.swimming;
    if(!flatten)release();
    if(flat.hidden===flatten)flat.hidden=!flatten;
    if(!available)expanded=false;
    document.body.toggleAttribute('data-island-compact',available&&!expanded);
    if(toggle.hidden===available)toggle.hidden=!available;
    label();
  }
  onLocale(label);
  toggle.onclick=()=>{expanded=!expanded;sync()};
  sync();window.setInterval(sync,240);
}
