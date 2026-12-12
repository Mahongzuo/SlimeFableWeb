import './slime-hud.css';
import {tx} from '../i18n/locale';
import {elementHandIcon, handIcon, type HandIconId} from './hand-icons';
import type {SlimeCharacter} from '../slime/character';
import {ELEMENT_ORDER,elements} from '../slime/elements';
import {CHANNEL_NAMES,type SkillSlot} from '../slime/skills';

const SKILL_SLOT_ICON: Record<SkillSlot, HandIconId> = {
  E: 'skill-e',
  R: 'skill-r',
  Q: 'skill-q',
};

interface HudFeatures {
  elements: boolean;
  skills: boolean;
  health?: boolean;
}

export function mountSlimeHud(
  actor: SlimeCharacter,
  features: HudFeatures = {elements: true, skills: true},
  parent: HTMLElement = document.body,
) {
  const root = document.createElement('div');
  root.className = 'slime-hud';
  root.hidden = true;
  const health = features.health ? '<label class="health-meter card">生命 <span></span><progress aria-label="生命值"></progress></label>' : '';
  const jewels = features.elements ? `<div class="elements card" role="group" aria-label="切换元素">${ELEMENT_ORDER.map((id,i)=>{
    const e=elements[id];
    return `<button class="el" data-el="${id}" style="--c:${e.color}" aria-label="${e.name}属性"><kbd>${i+1}</kbd><i>${elementHandIcon(id, {size: 20})}</i><span>${e.name}</span><em class="el-cd"></em></button>`;
  }).join('')}</div>` : '';
  const skills = features.skills ? `<div class="skills-dock card" id="skills-dock"><div class="sk-role" id="sk-role"></div>
    <div class="sk-row">${actor.canChannel?`<button class="sk-btn channel-btn" type="button" aria-label="点按普攻，长按施放环境魔法"><b class="sk-ico">${handIcon('sparkle', {size: 20})}</b><span class="sk-name"></span></button>`:''}${(['E','R','Q'] as const).map(slot =>
      `<button class="sk-btn${slot==='Q'?' sk-ult':''}" data-skill="${slot}">${slot==='Q'?'<span class="sk-ring"></span>':''}<span class="sk-key">${slot}</span><b class="sk-ico">${handIcon(SKILL_SLOT_ICON[slot], {size: slot === 'Q' ? 24 : 20})}</b><span class="sk-name"></span><em class="sk-cd"></em></button>`
    ).join('')}</div></div>` : '';
  root.innerHTML = `<div class="element-stack">${health}${jewels}</div>${skills}`;
  parent.appendChild(root);

  const elementButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.el'), button =>
    ({button, id:Number(button.dataset.el), mask:button.querySelector<HTMLElement>('.el-cd')!}));
  const skillButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-skill]'), button => ({
    button, icon:button.querySelector('b')!, name:button.querySelector('.sk-name')!,
    mask:button.querySelector<HTMLElement>('.sk-cd')!,
  }));
  const channelButton=root.querySelector<HTMLButtonElement>('.channel-btn');
  const channelName=channelButton?.querySelector('.sk-name');
  const role = root.querySelector('.sk-role');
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
    nextRefresh = 0;
  });
  let nextRefresh = 0;
  function paintLabel(el: Element, zh: string) {
    const node = el as HTMLElement;
    if (node.dataset.zh === zh) return;
    node.dataset.zh = zh;
    node.textContent = zh;
  }
  function update(visible: boolean, hp?: {current:number; max:number}) {
    root.hidden = !visible;
    if (!visible) { nextRefresh = 0; return; }
    const now = performance.now();
    if (now < nextRefresh) return;
    nextRefresh = now + 45;
    const state = actor.getCombatHudState();
    const element = elements[state.element];
    root.style.setProperty('--accent',element.color);
    if (hp && healthBar && healthText) {
      healthBar.max = hp.max;
      healthBar.value = hp.current;
      healthText.textContent = Math.ceil(Math.max(0,hp.current)) + ' / ' + hp.max;
    }
    elementButtons.forEach(({button,id,mask}) => {
      const active = id === state.element;
      const cooling = !active && state.switchCd > 0.01;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
      button.classList.toggle('cooling',cooling);
      mask.style.setProperty('--cd-pct', cooling ? Math.round(100*state.switchCd/state.switchMax)+'%' : '0%');
      const switchText = cooling ? state.switchCd.toFixed(1) : '';
      if (mask.textContent !== switchText) mask.textContent = switchText;
    });
    if(channelName) paintLabel(channelName, CHANNEL_NAMES[state.element]);
    if (role) {
      const roleKey = `${state.element}:${state.role}`;
      if (role.getAttribute('data-role-key') !== roleKey) {
        role.setAttribute('data-role-key', roleKey);
        role.innerHTML = `${elementHandIcon(state.element, {size: 14})}<span></span>`;
        paintLabel(role.querySelector('span')!, `${element.name} · ${state.role}`);
      }
    }
    for (const {button,icon,name,mask} of skillButtons) {
      const slot = button.dataset.skill as SkillSlot;
      const skill = state.skills.find(s => s.slot === slot)!;
      const cooling = skill.cd > 0.05;
      const tip = skill.trial?tx('首次试招 · 免能量和冷却'):skill.name+'（'+skill.slot+'） · 冷却 '+skill.maxCd+' 秒'+(skill.energyCost?' · 能量 '+skill.energyCost:'');
      if (button.dataset.tip !== tip) { button.dataset.tip = tip; button.title = tip; }
      const iconKey = `${state.element}:${slot}`;
      if (icon.getAttribute('data-icon-key') !== iconKey) {
        icon.setAttribute('data-icon-key', iconKey);
        icon.innerHTML = slot === 'Q'
          ? handIcon('skill-q', {size: 24})
          : slot === 'E'
            ? elementHandIcon(state.element, {size: 20})
            : handIcon('skill-r', {size: 20});
      }
      paintLabel(name, skill.shortName);
      button.classList.toggle('cooling',cooling);
      button.classList.toggle('ready',skill.ready);
      button.classList.toggle('ult-full',skill.slot === 'Q' && skill.ready);
      if (skill.slot === 'Q') button.style.setProperty('--energy', skill.trial?'100%':Math.round(100*state.energy/state.maxEnergy)+'%');
      mask.style.setProperty('--cd-pct', cooling ? Math.round(100*skill.cd/skill.maxCd)+'%' : '0%');
      const cdText = cooling ? (skill.cd >= 10 ? String(Math.ceil(skill.cd)) : skill.cd.toFixed(1)) : '';
      if (mask.textContent !== cdText) mask.textContent = cdText;
    }
  }
  return {update, dispose: () => root.remove()};
}
