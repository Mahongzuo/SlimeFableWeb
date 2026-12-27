import {novemberPage,gestures} from '../../content/november-book';
import type {GateGuide} from '../../content/gate-help';
import {L,tx} from '../i18n/locale';
export function novemberGuide(id:string):GateGuide|undefined{
 const page=novemberPage(id);
 if(!page||new URLSearchParams(location.search).has('classic'))return;
 const text=(a:string,b:string)=>tx(L(a,b));
 if(page.gate===3)return {
   title:text('守好六轮','Guard six waves'),
   steps:[text('点「推荐布防」布置水、风设备，也可先选工具再点编号。','Tap Suggested setup for water and wind or pick a tool and a number.'),
    text('点开始。塔会自动工作，支援亮起时可点。每两轮换一段，整备时再点一次推荐。','Start the wave. Towers fire automatically. Tap support when lit. Repeat setup after each turn in the path.'),
    text('第六轮后等史莱姆就位，按 F 或点高亮按钮完成，随后领取纪念品。','After wave six, wait for your slime. Press F or tap the highlighted button, then claim the keepsake.')],
   repair:text('没守住就点「重试本轮」，重新布防即可。','Retry the wave and rearrange your towers.'),
   optional:text('无失误、不用支援是额外挑战。','A clean run and no support are optional.')
 };
 if(page.gate===4)return {
   title:text('点亮三段金框','Light three sets of gold tiles'),
   steps:[text('棋盘出现后，看 ① 和 ②，依次点这两格交换。','Tap the suggested ① and ② to swap them.'),
    text('让三枚同色连起来，优先消掉金框中的棋子。点一下棋子看可换邻格。','Line up three of one colour. Prioritize gold targets. Tap a piece to see adjacent moves.'),
    text('三段完成后点「查看通关纪念品」。','Clear all three stages, then tap the keepsake button.')],
   repair:text('点「提示一步」再试。步数用完，点「从本段再试」。','Ask for a hint. If moves run out, retry this stage.'),
   optional:text('继续冲分可跳过。','Extra scoring is optional.')
 };
 return {title:text(page.zh,page.en),
   steps:[text('点「前往」走到亮圈，或按 WASD 移动。每到一处再点纸签或按提示键。','Tap Go or use WASD to enter the ring. Tap the tag again or press its key.'),
   ...page.actions.map(a=>{
     const [zh,en,k]=gestures[a],button=k.replace('Key','').replace('ShiftLeft','Shift');
     if(a==='F')return text('到最后的亮圈，按 F 或点「'+page.zh+'」。','Reach the final ring. Press F or tap “'+page.en+'”.');
     const tips={G:text('自动瞄准。','Auto-aim.'),X:text('召回两团。','Bring both back.'),C:text('点一次等收身。','Tap once and wait.'),B:text('在圈里跳起。','Jump inside the ring.'),S:text('沿光带滑行。','Ride the trail.'),T:text('亮段有加分。','Green gives a bonus.'),J:text('打掉一层泡盾。','Break a shield.')};
     return button+'  ·  '+text(zh,en)+'　'+tips[a];
   })],
   repair:text('没到位就再点「前往」。错过绿段也能过关，不用重来。','Tap Go again to get into position. Missing green never resets your progress.'),
   optional:text('三枚银杏叶可选。走近就能收集。','The three leaves are optional. Walk over them to collect.')};
}
