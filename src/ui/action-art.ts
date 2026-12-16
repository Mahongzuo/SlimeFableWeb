import {paint} from './ink-feedback';
import {onLocale,tx} from '../i18n/locale';

// Each silhouette uses a 48-unit drawing grid. Negative space remains transparent.
const paths = {
  wing:'M4 40Q14 10 44 5L37 17 24 20 35 21 29 27 18 28 26 31 12 34 4 43Q14 24 33 14 15 20 4 40Z M5 27L9 16 23 10Q11 16 5 27',
  blades:'M4 35Q25 30 40 6Q39 24 4 35M42 13Q45 31 9 42Q35 28 42 13M4 10Q5 22 38 38Q15 22 4 10M9 9Q23 11 30 15Q21 8 9 9',
  vortex:'M42 7C27 2 1 9 4 16Q6 21 22 18C-6 16 22 5 42 7M43 10C40 20 12 19 9 26Q9 30 18 30C13 26 48 24 43 10M36 25C27 31 6 31 22 45Q16 38 26 35L22 40Q35 35 36 25',
  cage:'M24 9a16 16 0 1 0 0 32 16 16 0 1 0 0-32M24 12a13 13 0 1 1 0 26 13 13 0 1 1 0-26M14 25Q16 15 25 15L21 19Q18 19 14 25M31 3a4 4 0 1 0 8 0 4 4 0 1 0-8 0M3 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M34 37a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  wave:'M10 28Q19 2 37 13Q26 11 29 24Q25 19 25 16Q20 18 18 26L24 23Q21 29 10 28M4 25C-6 42 57 42 43 23C45 34 5 36 4 25M12 39Q28 48 39 37Q28 42 12 39M34 21L39 15 40 21Z',
  tide:'M10 4H38L35 8H13ZM13 10H35Q35 18 27 24Q35 30 35 38H13Q13 30 21 24Q13 18 13 10M17 14Q20 19 24 21L31 14ZM18 35H30L24 28ZM10 40H38L35 44H13ZM6 18L10 24 6 30 3 24ZM42 18L45 24 42 30 38 24Z',
  burst:'M9 4H39L35 9H13ZM12 11H33L23 21 25 15 17 14 21 23 14 20ZM35 12L33 22 27 25 29 20ZM12 38L14 27 25 22 20 32 25 28 22 38ZM26 38L30 27 35 31 37 38ZM10 41H38L35 45H13ZM2 16L10 20 9 25ZM46 29L38 26 39 21Z',
  flare:'M44 4L31 27C25 49 1 43 5 26Q7 18 20 15L12 22ZM11 33Q21 39 27 24Q24 29 19 28L18 24Q10 27 11 33M4 21L12 12 25 9ZM25 42L36 29 42 21 36 35Z',
  lava:'M2 40L15 25 18 30 24 11 30 29 34 24 46 40 33 35 27 31 30 40 23 34 17 42 18 33ZM7 8L16 18 11 21ZM33 17L45 6 38 21ZM16 4L21 8 19 14ZM27 3L33 6 28 11Z',
  sun:'M24 11a13 13 0 1 0 0 26 13 13 0 1 0 0-26M14 25Q17 32 26 34Q15 36 14 25M19 9L24 1 29 9ZM9 19L1 24 9 29ZM39 19L47 24 39 29ZM18 39L24 47 30 39ZM4 4L14 10 10 14ZM44 4L38 14 34 10ZM6 43L10 34 14 38ZM43 43L34 38 38 34Z',
  bolt:'M25 4H38L25 20H36L11 46 20 27H10ZM7 29L10 34 4 39ZM37 12L45 7 40 17Z',
  chain:'M5 25L20 8 18 18 32 7 29 20 45 12 27 33 28 26 14 39 17 24ZM3 32L8 28 12 33 7 38ZM34 34L39 29 44 34 39 39Z',
  storm:'M24 3L43 14 39 31 34 37 39 16 27 9 21 10 10 16 14 34 9 31 5 14ZM24 13L32 12 24 23 32 21 16 43 21 29 15 30ZM28 38L35 33 29 44Z',
  shadow:'M4 41L17 17 43 5 31 21 33 13ZM12 41L40 19 28 37 28 30ZM4 29L8 13 26 6Z',
  rift:'M9 44L20 25 12 29 23 9 26 18 43 3 30 23 41 19 21 41 24 29ZM6 9L16 12 11 21ZM40 29L41 40 30 38Z',
  void:'M12 23A13 13 0 0 1 37 19Q31 10 20 19ZM35 25A13 13 0 0 1 11 30Q18 39 28 30ZM4 38C-12 25 41 9 45 13Q32 13 11 27C2 33 7 33 16 30L45 15Q38 30 4 38',
  rock:'M5 22L11 9 20 6 22 19 13 24ZM23 6L33 8 38 19 26 18ZM41 21L39 33 25 43 18 34 30 23ZM5 25L14 27 25 22 16 32 20 39 8 34Z',
  ridge:'M2 35L8 19 14 29 11 39ZM13 39L23 4 28 18 24 34ZM26 38L36 13 40 28 44 32 40 39 34 31Z',
  cut:'M3 40L44 4 26 26 29 25ZM5 26L11 11 27 7 17 17ZM21 41L38 34 41 19 31 32ZM6 35L20 20 13 31Z',
  attack:'M4 39Q20 38 43 5Q41 25 4 39M10 44Q33 35 41 20Q39 37 10 44M15 4L18 12 26 15 18 18 15 26 12 18 4 15 12 12Z',
  dodge:'M2 34L18 12H28L12 34ZM18 34L34 12H45L29 34ZM2 24L6 16 13 14Z',
  jump:'M7 34Q7 24 17 18L12 19 24 6 36 19 31 18Q41 24 41 34C38 42 10 42 7 34M17 29a2 3 0 1 0 4 0 2 3 0 1 0-4 0M27 29a2 3 0 1 0 4 0 2 3 0 1 0-4 0M4 29L2 17 8 23ZM44 29L40 23 46 17Z',
  form:'M3 26Q3 9 17 8Q25 8 29 14Q11 11 12 32Q4 31 3 26M15 33C15 11 42 10 45 33C44 43 15 43 15 33M23 29a2 3 0 1 0 4 0 2 3 0 1 0-4 0M33 29a2 3 0 1 0 4 0 2 3 0 1 0-4 0M36 2L38 7 43 9 38 11 36 16 34 11 29 9 34 7Z',
  dive:'M20 5H28V20L39 14 24 32 9 14 20 20ZM3 33Q10 28 17 33T31 33T45 33V38Q38 33 31 38T17 38T3 38Z',
  rise:'M20 30H28V15L39 21 24 3 9 21 20 15ZM3 33Q10 28 17 33T31 33T45 33V38Q38 33 31 38T17 38T3 38Z',
  boat:'M22 3V25H5ZM25 7L40 24H25ZM3 28H45L36 38H12ZM4 42Q13 38 22 42T44 41Q35 47 22 45T4 42',
  flat:'M3 34Q4 26 16 26H32Q44 26 45 34Q36 40 3 34M21 4H27V13L35 10 24 22 13 10 21 13Z',
  aim:'M24 6a18 18 0 1 0 0 36 18 18 0 1 0 0-36M24 9a15 15 0 1 1 0 30 15 15 0 1 1 0-30M24 18L30 24 24 30 18 24Z',
  recall:'M3 20L19 6V15C43 9 51 36 25 43C41 33 36 17 19 22V31Z',
  bell:'M7 34Q13 27 13 20Q13 10 21 9V5H27V9Q35 10 35 20Q35 27 41 34ZM16 26L19 14 19 25ZM18 37H30Q24 48 18 37Z',
  flower:'M24 42C1 38 2 24 2 24L12 27 7 13 18 20 24 4 30 20 41 13 36 27 46 24Q43 38 24 42M24 36L19 27 24 17 29 27Z',
  lock:'M6 20H12V15a12 12 0 0 1 24 0V20H42V42H6ZM17 20H31V15a7 7 0 0 0-14 0ZM21 28L24 25 27 28 26 36H22Z',
};
export type ArtId=keyof typeof paths|'clone'|'interact'|'ladder'|'surface'|'slow'|'hook'|'rewind';
const named:Record<string,ArtId>={
  疾风步:'wing',岚刃回旋:'blades',天穹龙卷:'vortex',龙卷:'vortex',
  水牢泡:'cage',回澜:'wave',凝时回澜:'tide',沧海穹:'cage',
  爆炎弹:'flare',熔火喷发:'lava',天坠爆炎:'sun',龙息:'flare',
  落雷:'bolt',连锁闪电:'chain',万钧雷狱:'storm',
  影袭:'shadow',千裂:'rift',蚀界黑洞:'void',蚀渊:'void',
  崩岩拳:'rock',裂地石脊:'ridge',裂地脊:'ridge',断界一线:'cut',陨岳:'rock',
};
export function skillArt(name:string):ArtId {
  if(named[name])return named[name];
  if(/铃|钟|妮儿/.test(name))return 'bell';
  if(/花|糯糯/.test(name))return 'flower';
  return 'blades';
}
export function icon(id:ArtId) {
  const outline=id in paths?paths[id as keyof typeof paths]:paths.attack;
  return `<svg aria-hidden="true" viewBox="0 0 48 48" fill="currentColor" fill-rule="evenodd"><path d="${outline}"/></svg>`;
}
export function keycap(key:string) {
  const mouse=key==='LMB'||key==='RMB';
  const label=mouse?`<svg viewBox="0 0 16 20" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="17" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path fill="currentColor" transform="${key==='RMB'?'translate(16 0) scale(-1 1)':''}" d="M3 9V7Q3 3 7 3V9Z"/></svg>`:key;
  return `<kbd aria-hidden="true" data-binding="${key}" class="mist-key">${label}</kbd>`;
}
const captions=new WeakMap<HTMLButtonElement,{key:string;name:string}>();
function actionHint(name:string,key:string){
  return tx(name)+(key?' · '+(key==='LMB'?tx('左键'):key==='RMB'?tx('右键'):key):'');
}
onLocale(()=>{
  if(typeof document==='undefined')return;
  document.querySelectorAll<HTMLButtonElement>('button.mist-action').forEach(b=>{
    const caption=captions.get(b);
    if(!caption)return;
    const hint=actionHint(caption.name,caption.key);
    b.dataset.tip=hint;b.setAttribute('aria-label',hint);
  });
});
export function setAction(b:HTMLButtonElement,action:string,id:ArtId,key:string,name:string) {
  const hint=actionHint(name,key);
  if(b.dataset.tip===hint&&b.dataset.art===id&&b.dataset.hudSlot===action)return;
  captions.set(b,{key,name});paint(b,id);
  b.classList.add('mist-action');b.dataset.hudSlot=action;b.dataset.art=id;
  b.dataset.tip=hint;b.setAttribute('aria-label',hint);b.setAttribute('data-i18n-skip','');
  b.innerHTML='<b class="sk-ico">'+icon(id)+'</b><em class="sk-cd"></em>'+(key?keycap(key):'');
}

// Adapt existing puzzle controls without replacing their pointer/keyboard handlers.
export function decorateTools(container:HTMLElement){
  const specs:Record<string,[string,ArtId,string]>={
    aim:['Q','aim','Q'],shoot:['attack','clone','G'],fire:['attack','clone','G'],
    recall:['E','recall','X'],attack:['attack','attack','J'],spread:['dodge','flat','C'],
    jump:['jump','jump','Space'],interact:['form','interact','F'],use:['form','interact','F'],latch:['R','hook','R'],
  };
  for(const b of Array.from(container.querySelectorAll('button'))){
    const id=b.dataset.do??b.dataset.w??b.dataset.action??(b.dataset.key==='KeyC'?'spread':'');
    const spec=specs[id];if(!spec)continue;
    setAction(b,...spec,(b.textContent??'').replace(/ [A-Z]$/,''));
  }
}
