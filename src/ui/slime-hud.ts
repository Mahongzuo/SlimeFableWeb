import {bindVital} from './vital';
import './slime-hud.css';
import {basicArt,paint,equippedArt,jumpFeedback,readyFlash} from './ink-feedback';
import './action.css';
import {counterNames} from '../slime/resonance';
import {locale,tx} from '../i18n/locale';
import {icon,keycap,skillArt,setAction} from './action-art';
import type {SlimeCharacter} from '../slime/character';
import {ELEMENT_ORDER,elements} from '../slime/elements';
import {CHANNEL_NAMES,type SkillSlot} from '../slime/skills';

interface HudFeatures {
  elements: boolean;
  skills: boolean;
  health?: boolean;
  primary?: boolean;
  jump?: boolean;
}

export function mountSlimeHud(
  actor: SlimeCharacter,
  features: HudFeatures = {elements: true, skills: true},
  parent: HTMLElement = document.body,
) {
  const root = document.createElement('div');
  root.className = 'slime-hud';
  root.hidden = true;
  const health = features.health ? '<label class="health-meter"><span></span><progress aria-label="生命值"></progress></label>' : '';
  const jewels = features.elements ? `<div class="elements hud-party" role="group" aria-label="切换元素">${ELEMENT_ORDER.map((id,i)=>
    `<button type="button" class="el" data-el="${id}" aria-label="${elements[id].name}属性"><span class="form-member-face" style="background-position:${(i%3)*50}% ${Math.floor(i/3)*100}%"></span><kbd>${i+1}</kbd><em class="el-cd"></em></button>`
  ).join('')}</div>` : '';
  const primary = features.primary??actor.canChannel;
  const skills = features.skills ? `<div class="skills-dock"><div class="sk-row">
    ${primary?`<button class="sk-btn channel-btn mist-action" type="button" data-hud-slot="attack"><b class="sk-ico">${icon('attack')}</b>${keycap('LMB')}</button>`:''}
    ${(['E','R','Q'] as const).map(slot =>
      `<button type="button" class="sk-btn mist-action" data-hud-slot="${slot}" data-skill="${slot}"><b class="sk-ico"></b><em class="sk-cd"></em>${keycap(slot)}</button>`
    ).join('')}</div></div>` : '';
  root.innerHTML = `<div class="element-stack">${health}${jewels}</div>${skills}`;
  parent.appendChild(root);

  const elementButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.el'), button =>
    ({button, id:Number(button.dataset.el), mask:button.querySelector<HTMLElement>('.el-cd')!}));
  const skillButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-skill]'), button => ({
    button, icon:button.querySelector('b')!,
    mask:button.querySelector<HTMLElement>('.sk-cd')!,
  }));
  let jumpButton:HTMLButtonElement|undefined;
  if(features.jump){
    const jump=jumpButton=document.createElement('button');
    setAction(jump,'jump','jump','Space','跳跃');
    root.append(jump);
    bindHold(jump,()=>actor.setJumpHeld(true),()=>actor.setJumpHeld(false));
    jump.onclick=e=>{if(!e.detail&&actor.magicInputAvailable)actor.jump();};
  }
  const channelButton=root.querySelector<HTMLButtonElement>('.channel-btn');

  const healthBar = root.querySelector('progress');
  const healthText = root.querySelector('.health-meter span');
  const ult=actor.magic?root.querySelector<HTMLButtonElement>('[data-skill="Q"]'):null;
  function bindHold(button:HTMLButtonElement|null,onDown:(id:number)=>void,onUp:(id:number,cancel:boolean)=>void){
    if(!button)return;
    let pointer:number|null=null;
    button.addEventListener('pointerdown',event=>{
      if(pointer!==null||event.button!==0||root.hidden||!actor.magicInputAvailable)return;
      event.preventDefault();pointer=event.pointerId;
      button.setPointerCapture(pointer);onDown(pointer);
    });
    const finish=(event:PointerEvent)=>{
      if(event.pointerId!==pointer)return;
      onUp(pointer,event.type!=='pointerup');pointer=null;
    };
    button.addEventListener('pointerup',finish);
    button.addEventListener('pointercancel',finish);
    button.addEventListener('lostpointercapture',finish);
    button.addEventListener('contextmenu',event=>event.preventDefault());
  }
  bindHold(channelButton,id=>actor.beginPrimary(id),(id,cancel)=>cancel?actor.cancelPrimary(id):actor.endPrimary(id));
  bindHold(ult,()=>actor.pressUltimate(),(_id,cancel)=>cancel?actor.cancelMagicInput():actor.releaseUltimate());
  root.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || root.hidden || actor.mode !== 'play') return;
    if (button.dataset.el !== undefined) actor.setElement(Number(button.dataset.el));
    else if(button===ult){
      // A keyboard-generated activation has no matching pointerdown.
      if(event.detail===0){actor.pressUltimate();actor.releaseUltimate();}
    }else if(button===channelButton){
      if(event.detail===0)actor.attack();
    }else if (button.dataset.skill) actor.castSkill(button.dataset.skill as SkillSlot);

  });

  function update(visible: boolean, hp?: {current:number; max:number}) {
    root.hidden = !visible;
    if (!visible) return;
    if(jumpButton)jumpFeedback(jumpButton,actor.jumpFeedback);
    const state = actor.getCombatHudState();
    const element = elements[state.element];
    root.style.setProperty('--accent',element.color);
    if (hp && healthBar && healthText) {
      bindVital(healthBar.parentElement!,state.element);
      if(healthBar.max!==hp.max)healthBar.max=hp.max;
      if(healthBar.value!==hp.current)healthBar.value=Math.max(0,hp.current);
      healthBar.parentElement!.classList.toggle('critical',hp.current<hp.max*.26);
      const caption=tx('生命值')+'　'+Math.ceil(Math.max(0,hp.current))+' / '+hp.max;
      if(healthText.textContent!==caption)healthText.textContent=caption;
    }
    elementButtons.forEach(({button,id,mask}) => {
      const active = id === state.element;
      const cooling = !active && state.switchCd > 0.01;
      button.classList.toggle('active',active);
      button.disabled=cooling;
      button.setAttribute('aria-pressed',String(active));
      button.classList.toggle('cooling',cooling);
      mask.style.setProperty('--cd-pct', cooling ? Math.round(100*state.switchCd/state.switchMax)+'%' : '0%');
      const switchText = cooling ? state.switchCd.toFixed(1) : '';
      if (mask.textContent !== switchText) mask.textContent = switchText;
    });
    if(channelButton){
      const basic=basicArt[state.element];
      if(channelButton.dataset.art!==basic){channelButton.dataset.art=basic;paint(channelButton,basic);}
      const label=actor.resonance?.counter?counterNames[state.element][locale()==='en'?1:0]:tx('普攻');
      const tip=label+' · '+tx('左键')+(actor.canChannel?' / '+tx(CHANNEL_NAMES[state.element]):'');
      if(channelButton.dataset.tip!==tip){
        channelButton.dataset.tip=tip;channelButton.setAttribute('aria-label',tip);
      }
      const charge=actor.primaryCharge;
      channelButton.classList.toggle('charging',charge>0);
      channelButton.style.setProperty('--charge',charge*100+'%');
    }
    for (const {button,icon:art,mask} of skillButtons) {
      const slot = button.dataset.skill as SkillSlot;
      const skill = state.skills.find(s => s.slot === slot)!;
      const time=slot==='Q'&&state.element===0&&skill.name==='凝时回澜'?state.tideLeft??0:0;
      const cooling = !time&&skill.cd > 0.01;
      const burst=locale()==='en'?'Burst':'引爆';
      const tip = (time?burst:tx(skill.name))+' · '+slot+(skill.trial?' · '+tx('首次 Q · 免能量'):'');
      if (button.dataset.tip !== tip) { button.dataset.tip=tip;button.setAttribute('aria-label',tip); }
      const glyph=time?'burst':skillArt(skill.name);
      if (button.dataset.art!==glyph) {
        button.dataset.art=glyph;
        art.innerHTML=icon(glyph);
      }
      paint(button,equippedArt('',slot,skill.name)||glyph);
      button.classList.toggle('ink-unavailable',!skill.ready&&!time&&!cooling);
      button.classList.toggle('guiding',slot==='Q'&&actor.holdingUltimate&&!time);
      button.classList.toggle('closing',time>0&&time<=.4);
      if(!cooling&&button.classList.contains('cooling')&&!time){
        readyFlash(button);
      }
      button.classList.toggle('tide-armed',!!time);
      if(time)button.dataset.tide=(Math.ceil(time*10)/10).toFixed(1)+'s';
      else if(button.dataset.tide)delete button.dataset.tide;
      button.classList.toggle('cooling',cooling);
      button.classList.toggle('ready',!!time||skill.ready);
      button.classList.toggle('ult-full',skill.slot === 'Q' && skill.ready);
      if (skill.slot === 'Q') button.style.setProperty('--energy', skill.trial?'100%':Math.round(100*state.energy/state.maxEnergy)+'%');
      mask.style.setProperty('--cd-pct', cooling ? Math.round(100*skill.cd/skill.maxCd)+'%' : '0%');
      const cdText = cooling ? (skill.cd >= 10 ? String(Math.ceil(skill.cd)) : (Math.ceil(skill.cd*10)/10).toFixed(1)) : '';
      const readout=time?button.dataset.tide!:cdText;
      if (mask.textContent !== readout) mask.textContent = readout;
    }
  }
  return {update, dispose: () => root.remove()};
}
