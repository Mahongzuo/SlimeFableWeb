import {UMBRELLA,type UmbrellaLogic} from '../slime/umbrella';

const sheets:Record<string,string[]>={
  element:['windHit','wing','blades','vortex','fireHit','flare','lava','sun','waterHit','cage','wave','tide'],
  night:['voltHit','bolt','chain','storm','stoneHit','rock','ridge','cut','darkHit','shadow','rift','void'],
  tools:['interact','clone','rewind','hook','shell','surface','ladder','run','attack','slow','sprout','ray'],
  motion:['dodge','jump','form','umbrella','dive','rise','boat','flat','aim','recall','lock','burst'],
  hero:['sword','thrust','cross','radiant','chime','bell','rings','bells','note','flower','vine','lotus'],
};
const sprites=new Map(Object.entries(sheets).flatMap(([sheet,ids])=>ids.map((id,i)=>[id,{sheet,x:i%4,y:Math.floor(i/4)}] as const)));
export const basicArt=['waterHit','windHit','fireHit','voltHit','darkHit','stoneHit'];
export function paint(b:HTMLButtonElement,id:string){
  if(b.dataset.paint===id)return;
  const {sheet,x,y}=sprites.get(id)??sprites.get('windHit')!;
  b.dataset.paint=id;
  b.style.setProperty('--paint',`url("/journal-art/${sheet}.webp")`);
  b.style.setProperty('--wash-x',x*100/3+'%');b.style.setProperty('--wash-y',y*50+'%');
}
const forms:Record<string,string[]>={
  phoebe:['sword','thrust','cross','radiant'],
  guardian:['chime','bell','rings','bells'],
  florolo:['note','flower','vine','lotus'],
};
export function equippedArt(owner:string,slot:string,name:string){
  if(slot==='dodge')return 'dodge';
  if(name.includes('湫比'))owner='phoebe';
  if(name.includes('妮儿'))owner='guardian';
  if(name.includes('糯糯'))owner='florolo';
  const set=forms[owner];if(!set)return '';
  const native=['裂光突进','折光回锋','钟裂终式','落钟印','双环回震','三叠钟鸣','花谱','花间返奏','彼岸终曲'].findIndex(n=>name.endsWith(n));
  return set[native>=0?1+native%3:slot==='E'?1:slot==='R'?2:slot==='Q'?3:0];
}

export interface ActionState{
  cooldown?:number;duration?:number;charge?:number;active?:boolean;unavailable?:boolean;
}
export function feedback(b:HTMLButtonElement,s:ActionState){
  const left=s.cooldown??0,cd=left>.01,progress=s.charge??0;
  const was=b.classList.contains('cooling');
  b.classList.toggle('cooling',cd);
  b.classList.toggle('ink-live',!!s.active);
  b.classList.toggle('ink-unavailable',!!s.unavailable);
  b.classList.toggle('charging',progress>0);
  if(progress>0)b.style.setProperty('--charge',Math.min(progress,1)*100+'%');
  else if(b.style.getPropertyValue('--charge'))b.style.removeProperty('--charge');
  if(cd||was){
    let timer=b.querySelector<HTMLElement>('.sk-cd');
    if(!timer){timer=document.createElement('em');timer.className='sk-cd';b.append(timer);}
    const label=cd?(left>=10?Math.ceil(left).toString():(Math.ceil(left*10)/10).toFixed(1)):'';
    if(timer.textContent!==label)timer.textContent=label;
    timer.style.setProperty('--cd-pct',Math.min(100,left*100/(s.duration||left||1))+'%');
    if(!cd)readyFlash(b);
  }
}
export function readyFlash(b:HTMLButtonElement){
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    b.animate([{filter:'drop-shadow(0 0 5px #ffcb69) brightness(1.3)'},{filter:'none'}],{duration:290});
}
export function jumpState(umbrella:UmbrellaLogic,held:boolean){
  return {charge:umbrella.holdTime/UMBRELLA.holdOpenSeconds,active:held||umbrella.lifting,
    phase:umbrella.lifting?'lift':umbrella.open?'glide':umbrella.updraft?'wind':held?'jump':''};
}
export function jumpFeedback(b:HTMLButtonElement,state:ReturnType<typeof jumpState>){
  feedback(b,state);
  if(b.dataset.phase!==state.phase)b.dataset.phase=state.phase;
  if(b.dataset.art==='jump')paint(b,state.phase==='lift'||state.phase==='glide'?'umbrella':'jump');
}

// A captured input may be released over another control, or consumed by a scene.
const held=new Map<string,HTMLButtonElement>();
function release(id:string){
  const b=held.get(id);held.delete(id);
  if(b&&![...held.values()].includes(b))b.classList.remove('ink-down');
}
export function releaseInputs(){
  for(const id of held.keys())release(id);
}
function mark(id:string,key:string,target?:HTMLButtonElement|null){
  if(held.has(id)||document.querySelector('dialog[open]'))return;
  const b=target??Array.from(document.querySelectorAll<HTMLButtonElement>('button.mist-action')).find(x=>
    x.querySelector('kbd')?.dataset.binding===key&&x.getClientRects().length);
  if(!b||b.disabled||b.hidden)return;
  b.classList.add('ink-down');held.set(id,b);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)b.animate([{scale:'.89'},{scale:'1'}],{duration:155});
}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target instanceof Element&&e.target.closest('textarea,input,select,[contenteditable=true]'))return;
    mark(e.code,e.code.replace(/^Key/,'').replace(/^Shift(Left|Right)$/,'Shift'));
  },true);
  window.addEventListener('keyup',e=>release(e.code),true);
  window.addEventListener('pointerdown',e=>{
    const target=e.target instanceof Element?e.target:null;
    const button=target?.closest<HTMLButtonElement>('button.mist-action');
    if(button)mark('p'+e.pointerId,'',button);
    else if(target?.tagName==='CANVAS'&&e.pointerType!=='touch'&&(e.button===0||e.button===2))mark('p'+e.pointerId,e.button===2?'RMB':'LMB');
  },true);
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)
    window.addEventListener(type,e=>release('p'+e.pointerId),true);
  window.addEventListener('blur',releaseInputs);
  document.addEventListener('visibilitychange',releaseInputs);
  document.addEventListener('contextmenu',e=>{if(e.defaultPrevented===false&&!(e.target instanceof HTMLCanvasElement))releaseInputs();});
}
