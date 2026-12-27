import {initLocale,L,locale,setLocale,tx} from './i18n/locale';
import {mountI18n} from './i18n/apply';
import './ui/desktop-window.css';
import {installHarborInput} from './input/harbor';
import {spawnYaw} from './home/layout';
document.documentElement.dataset.page = 'home';
initLocale();

const cover=document.getElementById('sf-entry');
function stage(step:number, zh:string,en:string){
  if(!cover)return;
  cover.querySelector('progress')!.value=step;
  cover.querySelector('[role=status]')!.textContent=tx(L(zh,en));
}
async function boot(){
  // Keep the source language lightweight. Never switch the live interface
  // to English until the complete translation table has been installed.
  let translated=locale()==='en';
  const [{Game},{createGardenStage},{bindDesktopShortcuts}]=await Promise.all([
    import('./game/game'),import('./home/garden-stage'),import('./ui/desktop-window'),
    translated?import('./i18n/phrases'):undefined
  ]);
  performance.mark('sf-modules');
  document.addEventListener('change',e=>{
    const select=e.target;
    if(translated||!(select instanceof HTMLSelectElement)||!select.matches('[data-locale]')||select.value!=='en')return;
    e.stopPropagation();
    select.disabled=true;
    void import('./i18n/phrases').then(()=>{
      translated=true;setLocale('en');
    },()=>{
      select.value=locale();
      select.setCustomValidity('语言包下载失败，请重试。 / Could not load English. Please retry.');
      select.disabled=false;select.reportValidity();select.setCustomValidity('');
    }).finally(()=>{select.disabled=false;});
  },true);
  mountI18n();
  bindDesktopShortcuts();
  stage(2,'布置港口与家园…','Setting up your island…');
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const app=createGardenStage();
  performance.mark('sf-pipeline');
  (window as any).__app=app;
  const game=new Game(app);
  performance.mark('sf-world');
  // Warm the actual view toward the lectern, not the unused aerial title shot.
  // The character still owns the camera from the first playable frame.
  const [x,y,z]=game.slime.position,arm=game.slime.arm;
  app.controls.target.set(x,y+.28,z);
  app.camera.position.set(x+Math.sin(spawnYaw)*arm,y+.28+.15*arm,z+Math.cos(spawnYaw)*arm);
  app.controls.update();
  stage(3,'唤醒史莱姆…','Waking up your slime…');
  installHarborInput(game,app.renderer.domElement);
  app.run();
  function ready(){
    if(!game.slime.ready){
      if(game.slime.workerErrors.length){failed();return;}
      requestAnimationFrame(ready);return;
    }
    performance.mark('sf-ready');
    if(!cover)return;
    cover.inert=true;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      cover.remove();
      return;
    }
    const fade=cover.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease-out',fill:'forwards'});
    fade.onfinish=()=>cover.remove();
  }
  requestAnimationFrame(ready);
}
function failed(error?:unknown){
  if(error)console.error(error);
  stage(1,'未能进入凝露港。请重新载入。','Could not enter Dew Harbor. Please reload.');
  if(cover)cover.querySelector('button')!.hidden=false;
}
void boot().catch(failed);
