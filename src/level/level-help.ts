import {archiveGuide} from './archive-guide';
import {levelFeedback} from './level-feedback';
import {springGuide} from './april-guide';
import './april-journal.css';
import {decemberDay} from '../templates/december-journal';
import {touchHelpFor} from '../../content/winter-help';
import {novemberGuide} from './november-guide';
import {octoberGuide} from '../../content/october-guide';
import {julyGuide} from '../../content/july-help';
import {guideFor,endingHelp,type GateGuide} from '../../content/gate-help';
import {currentHelpHint,nextHelpMove,setReadingHelp,type BoardExample} from './help-state';
import './level-help.css';
import {tx,L} from '../i18n/locale';

function exampleDiagram(example:BoardExample){
  const figure=document.createElement('figure');figure.className='gh-diagram';
  const grid=document.createElement('div');grid.className='gh-grid';grid.setAttribute('aria-hidden','true');
  example.cells.forEach((cell,i)=>{
    const tile=document.createElement('span');
    if(cell.hole)tile.classList.add('gh-hole');
    else{
      tile.style.backgroundColor=cell.color;
      const index=example.pair.indexOf(i);
      if(index>=0){
        const number=document.createElement('b');number.textContent=String(index+1);
        tile.classList.add('gh-pair');tile.append(number);
      }else tile.textContent=cell.symbol;
      if(cell.target)tile.classList.add('gh-target');
    }
    grid.append(tile);
  });
  const caption=document.createElement('figcaption');
  caption.textContent=tx(L('返回棋盘后，依次点 1、2 两格交换。金框是当前目标。','Back on the board, tap 1 and 2 to swap. Gold outlines mark the targets.'));
  figure.append(grid,caption);return figure;
}

export function installGateHelp(id:string,fallback?:GateGuide){
  if(document.getElementById('gate-help'))return;
  const leafGuide=novemberGuide(id);
  const guide=leafGuide??octoberGuide(id)??springGuide(id)??guideFor(id)??archiveGuide(id)??fallback;if(!guide)return;
  const launcher=document.createElement('button');
  launcher.type='button';launcher.className='gate-help-launch';launcher.textContent='F1 帮助';
  if(archiveGuide(id))launcher.classList.add('jr-archive-help');
  launcher.setAttribute('aria-haspopup','dialog');launcher.setAttribute('aria-controls','gate-help');
  const panel=document.createElement('dialog');panel.id='gate-help';panel.setAttribute('aria-labelledby','gate-help-title');
  panel.innerHTML='<div class="gh-heading"><div><small>通关帮助</small><h2 id="gate-help-title"></h2></div><button class="gh-close" type="button" autofocus aria-label="关闭帮助">×</button></div><div class="gh-scroll"><section class="gh-current"><h3>现在怎么做</h3><p></p></section><section class="gh-repair"><h3>卡住时</h3><p></p></section><details class="gh-steps"><summary>看完整走法</summary><p class="gh-move" hidden></p><ol></ol><p class="gh-optional" hidden></p></details></div><footer><button type="button" class="gh-back">返回关卡</button></footer>';
  panel.querySelector('h2')!.textContent=guide.title;
  panel.querySelector('.gh-repair p')!.textContent=guide.repair;
  panel.querySelector('.gh-optional')!.textContent=guide.optional??'';
  (panel.querySelector('.gh-optional') as HTMLElement).hidden=!guide.optional;
  const touchHint=leafGuide||id.startsWith('08')&&!id.endsWith('-shot')&&!id.endsWith('-trial')?undefined:touchHelpFor(id);
  if(touchHint){
    const tip=document.createElement('p');tip.className='gh-touch';tip.textContent='触屏操作　'+touchHint;
    panel.querySelector('.gh-current')!.append(tip);
  }
  if(/^0[12]/.test(id)&&id.endsWith('-defense')){
    const note=document.createElement('p');
    note.textContent=tx(L('拖塔到空位。史莱姆落位后按 F 增幅，水台扩大范围，风台加强减速。机关旁的数字是此刻可命中的数量。','Drag a tower to an empty pad. Press F on arrival for extra water range or stronger wind slowing. The number shows available hits.'));
    panel.querySelector('.gh-current')!.append(note);
    const quick=document.createElement('p');
    quick.textContent=tx(L('点「推荐布阵」摆好本段的水、风设备。转弯后再点一次换防。第三轮若不能开始，先点高亮机关。','Quick setup places both towers. Tap it again when the route changes. If wave 3 is locked, tap the highlighted device.'));
    panel.querySelector('.gh-current')!.append(quick);
    if(id==='0101-defense'){
      const wheel=document.createElement('p');
      wheel.textContent=tx(L('按 G 投向左轮，压住后按 D 或点右绳前往，到位再按 F 拉紧。','Cast G at the left wheel. Once held, press D or tap to approach the right cord, then F to pull.'));
      panel.querySelector('.gh-current')!.append(wheel);
    }
  }
  if(decemberDay(id.slice(0,4))||/^0[12]/.test(id)&&id.endsWith('-match')){
    const extra=document.createElement('p');extra.className='gh-touch';
    const notes={
      defense:L('点「推荐布阵」放好本段的水、风设备。换路后再点一次。第三轮锁住时先点高亮机关。拖塔到空位换防。机关亮起的数字是此刻能触发的次数。','Tap Quick setup each time the lane changes. Use the highlighted device to unlock wave 3. Drag a tower to a free pad. The glowing machine shows how many hits it can make now.'),
      match:L('依次点 ①、② 试一次交换，也可点其他格查看邻格。青边能消除，金边还能推进目标。再次点原格取消。','Tap ① then ② for a suggested swap or choose your own. Mint clears pieces, gold also advances the objective. Tap again to cancel.'),
      skirmish:L('点纸签靠近，再点纸签投分身或回收。也可点地面移动。跟金点走，看 G 投出、X 收回。有刻度时等白针进入亮段。','Tap a tag to approach, then tap to cast or recall. Tap the ground to move freely. Follow the dots. G casts and X recalls. Wait for the white needle to enter the lit band.'),
      rpg:L('点纸签前往，再点执行。岔路可自己选，跟随纸签走推荐路线。停下按 Shift 或点滑步可向目标滑一段。看标记选动作，按 J 操作，最后在终点按 F。','Tap a tag to walk, then tap to act. Follow the suggested path or choose either branch. Stop and press Shift or tap Slide to glide toward the marker. Follow the J prompt, then press F at the finish.')
    };
    extra.textContent=tx(notes[id.slice(5) as keyof typeof notes]??L('点纸签靠近，再点操作。跳起确认只需点一次。也可用 WASD 走到金环按对应键。白针进亮段时确认。藏签可选。','Tap a tag to approach, then tap again to act. Jump combinations take one tap. Or use WASD and the indicated key. Confirm when the needle enters the band. Collectibles are optional.'));
    panel.querySelector('.gh-current')!.append(extra);
  }
  if(id.startsWith('01')&&!/-(defense|match|shot|trial)$/.test(id)){
    const note=document.createElement('p');
    note.textContent=tx(id==='0101-1823'?L('点纸签向书脊前进。走左边折页可避开起风时机，最后在红书签上站到刻度满。','Tap the tag to climb. Take the left fold to avoid timing the wind. Stay on the red ribbon until full.'):
      id==='0101-1864'?L('点纸签走上印钮。到纸角再点确认，选好落款后投分身压纸。','Tap the tag to climb the seal. Confirm at the corner, choose a spot and cast to hold the paper.'):
      id==='0101-rpg'?L('进蓝圈摊开，前滑一步，收身后往回滑，再按 F。','Flatten in the blue circle, skate forward, stand up and skate back, then press F.'):
      id==='0101-skirmish'?L('按 G 自动选中可用风标并投射。按 Q 可换目标。','Press G to target and cast. Q changes the target.'):
      /^01(0[2-9]|10)-skirmish$/.test(id)?L('点纸签靠近，按标记投分身或回收。第一团要留守时，跟金点走。','Tap the marker to move, cast or recall. Follow the dots when a clone needs to stay.'):
      L('点纸签靠近。到位后再点一次执行标记动作。跳起确认可一键完成，带刻度时等白针进绿段。','Tap the paper tag to move. Tap again to act. Jump combinations take one tap. Wait for the needle to enter green.'));
    panel.querySelector('.gh-current')!.append(note);
  }
  const ending=leafGuide?undefined:endingHelp(id);
  const steps=panel.querySelector('ol')!;
  for(const line of [...guide.steps,...(ending?[ending]:[])]){const item=document.createElement('li');item.textContent=line;steps.append(item);}
  document.body.append(panel);
  const renderFeedback=levelFeedback(launcher,panel,!!guide.optional);
  let prior:HTMLElement|null=null;
  function dock(){
    if(panel.open)return;
    const dialogs=Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).filter(d=>d!==panel);
    const modal=dialogs.at(-1);
    const header=document.querySelector<HTMLElement>('main header');
    const nav=id.startsWith('04')?':scope > nav,.ml-actions':'nav,.ml-actions';
    const host=modal??(launcher.classList.contains('jr-archive-help')||id==='1021-skirmish'||id==='0815-1920'?document.body:null)??header?.querySelector<HTMLElement>(nav)??header??(id.startsWith('10')?document.body:null);
    if(host&&launcher.parentElement!==host)host.append(launcher);
    launcher.classList.toggle('in-modal',!!modal);
    if(modal?.classList.contains('mode-keepsake'))renderFeedback();
  }
  const held=new Set<string>();
  function open(){
    if(panel.open)return;
    renderFeedback();
    if(id.startsWith('07')){
      const currentGuide=julyGuide(id,document.body.dataset.julyPath==='guard');
      if(currentGuide){
        panel.querySelector('h2')!.textContent=currentGuide.title;
        panel.querySelector('.gh-repair p')!.textContent=currentGuide.repair;
        panel.querySelector('.gh-optional')!.textContent=currentGuide.optional??'';
        steps.replaceChildren(...currentGuide.steps.map(line=>{const item=document.createElement('li');item.textContent=line;return item;}));
      }
    }
    const plate=document.querySelector<HTMLDialogElement>('.season-plate[open]');
    const receipt=document.querySelector('.mode-keepsake[open],section.receipt:not([hidden]),[data-read],.pause.complete');
    const current=plate?(plate.querySelector('output')?.textContent??'')+'　'+(plate.querySelector('p')?.textContent??''):
      receipt?tx(L('已完成这次挑战。关闭帮助可查看结果或回港。','Run complete. Close help to review your result or return to port.')):currentHelpHint();
    const tag=(id.startsWith('04')||decemberDay(id.slice(0,4)))&&!plate&&!receipt?document.querySelector<HTMLElement>('button.dec-point:not([hidden]) b'):null;
    const step=tag?tx(L('纸签','Tag'))+' · '+tag.textContent+'　':'';
    panel.querySelector('.gh-current p')!.textContent=step+(current?.trim()||guide!.steps[0]);
    (panel.querySelector('details') as HTMLDetailsElement).open=false;
    const move=panel.querySelector<HTMLElement>('.gh-move')!;move.hidden=true;move.textContent='';panel.querySelector('.gh-diagram')?.remove();
    panel.querySelector('.gh-bindings')?.remove();
    const labels=Array.from(document.querySelectorAll<HTMLElement>('.mist-action[data-tip]')).filter(b=>b.getClientRects().length).map(b=>b.dataset.tip!.split(' · ').map(label=>tx(label)).join(' · '));
    if(labels.length){
      const bindings=document.createElement('p');bindings.className='gh-bindings';
      bindings.textContent=tx(L('当前操作','Current actions'))+'　'+labels.join('　');
      panel.querySelector('.gh-current')!.append(bindings);
    }
    prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
    for(const code of [...held])dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));held.clear();
    setReadingHelp(true);panel.showModal();panel.querySelector<HTMLElement>('.gh-scroll')!.scrollTop=0;
  }
  const details=panel.querySelector('details')!;
  details.addEventListener('toggle',()=>{
    if(!details.open||!panel.open||document.querySelector('.season-plate[open]'))return;
    const example=nextHelpMove();
    if(!example)return;
    const move=panel.querySelector<HTMLElement>('.gh-move')!;
    move.textContent=typeof example==='string'?example:example.text;move.hidden=false;
    panel.querySelector('.gh-diagram')?.remove();
    if(typeof example!=='string')move.after(exampleDiagram(example));
  });
  function close(){
    if(!panel.open)return;
    panel.close();setReadingHelp(false);dock();
    const returnTo=prior?.isConnected&&prior!==document.body?prior:launcher;
    returnTo.focus({preventScroll:true});prior=null;
  }
  launcher.onclick=open;panel.querySelector<HTMLElement>('.gh-close')!.onclick=close;panel.querySelector<HTMLElement>('.gh-back')!.onclick=close;
  panel.addEventListener('cancel',e=>{e.preventDefault();close();});
  window.addEventListener('keydown',e=>{
    if(e.key==='F1'||e.code==='F1'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)(panel.open?close:open)();return;}
    if(panel.open){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();close();}return;}
    held.add(e.code);
  },true);
  window.addEventListener('keyup',e=>{held.delete(e.code);if(panel.open||e.code==='F1')e.stopImmediatePropagation();},true);
  window.addEventListener('blur',()=>held.clear());
  dock();const observer=new MutationObserver(dock);observer.observe(document.body,{childList:true});
  const dialogChanges=new MutationObserver(records=>{if(records.some(r=>r.target instanceof HTMLDialogElement))dock();});
  dialogChanges.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
}
