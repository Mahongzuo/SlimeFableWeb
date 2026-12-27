import {currentOuting,outingLines} from '../game/outing';
import {L,tx,onLocale} from '../i18n/locale';
import './level-feedback.css';

/** Keep the result next to existing controls, including inside native modal dialogs. */
export function levelFeedback(launcher:HTMLButtonElement,panel:HTMLDialogElement,optional:boolean){
  const badge=document.createElement('div');
  badge.className='journey-stamp';badge.dataset.i18nSkip='';
  badge.setAttribute('role','status');
  const note=document.createElement('div');
  note.className='journey-session';note.dataset.i18nSkip='';
  panel.querySelector('.gh-current')!.prepend(note);
  function render(){
    const o=currentOuting();if(!o)return;
    const lines=outingLines(o);
    const text=lines.join('  ·  ');
    note.textContent=text||(o.practice?tx(L('随机练习 · 单独计分，不发正式奖励','Practice · separate score, no official rewards')):
      optional?tx(L('正式挑战 · 收集条件见完整走法','Official run · see the walkthrough for optional finds')):tx(L('正式挑战','Official run')));
    if(!text)return;
    launcher.dataset.record='true';
    launcher.title=text;
    if(badge.textContent!==text)badge.textContent=text;
    const result=document.querySelector('.mode-keepsake[open] .mode-caption, section.receipt h2, .pause.complete h2, [data-read]') as HTMLElement|null;
    if(result){
      const target=result.hasAttribute('data-read')?result.parentElement:result;
      if(target&&target.nextSibling!==badge)target.after(badge);
    }
  }
  // save.add can emit several results synchronously, before the receipt is mounted.
  let requested=false;
  function queue(){
    if(requested)return;requested=true;
    requestAnimationFrame(()=>{requested=false;render()});
  }
  window.addEventListener('journey-result',queue);
  onLocale(queue);queue();
  return render;
}
