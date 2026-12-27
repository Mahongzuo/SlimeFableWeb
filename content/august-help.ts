import {L,tx} from '../src/i18n/locale';
import {command,timed,title} from '../src/templates/august-journal';
import {pages} from './august-journal';
import type {GateGuide} from './gate-help';
import {januaryMatches} from '../src/templates/january-match';
import {defenseMaps} from '../src/templates/january-defense';
export function augustGuide(id:string):GateGuide|undefined{
 if(!id.startsWith('08'))return;
 const day=id.slice(0,4),page=pages[id];
 if(id==='0815-1920')return {
   title:tx(L('把《劳动界》交给工友','Deliver the weekly')),
   steps:[tx(L('从印铺门口出发，先上木箱旁的矮屋顶，再到里弄拿手稿。点「前往」或按 T 可直接抵达。','Start by the press. Pick up the roof and alley drafts. Tap Go or press T to reach each spot.')),
   tx(L('到街尾站住近侧踏板，点「投分身」压住对面，柜门开后去拿第三份。','Stand on the first pad at the far end. Tap Cast to hold the other one, then pick up the third draft at the cabinet.')),
   tx(L('回陈编身边按 3 切水、F 交稿，或点「调墨开印」。再到三位工友身边逐一按 F 或点「送报」，送完最后一份就通关。','Return to the editor. Use 3 for Water then F, or tap Print. Press F or tap Deliver at each of the three readers. The third delivery finishes the chapter.'))],
   repair:tx(L('走偏了就点「前往」。柜门没开就站回踏板重新投。','Tap Go to get back on track. If the cabinet stays shut, stand on the pad and cast again.')),
   optional:tx(L('创刊号影印是可选收藏。','The facsimile is optional.'))};
 if(page){
   const lines=[tx(L('从近端起步。点「前往」走到金环，再点同一个标记操作。也可用 WASD 和提示键。','Start at the near edge. Tap Go to approach the gold ring, then tap the marker again. Or use WASD and the key shown.'))];
   for(const step of page.steps)lines.push(title(step)+' · '+command(step)[1]+(timed(step)?tx(L('，等白针进绿段。',' when the needle is in green.')):step.act==='cast'?tx(L('，自动瞄准，等灯亮。',' with auto aim. Wait for the lamp.')):''));
   if(page.alternate)lines.push(tx(L('开局可按 Q 或点「换路线」。另一条路线依次用 ','Switch route with Q before your first move. The alternate sequence is '))+page.alternate.map(s=>command(s)[1]).join(' → '));
   return {title:tx(L('沿金环完成这一页','Follow the gold rings')),steps:lines,
    repair:tx(L('离开金环就再点「前往」。错过绿段，稍等几秒会整条变绿。已经亮起的环会保留。','Tap Go to return. If you miss the timing, the entire bar turns green after a few seconds. Lit rings stay lit.')),
    optional:tx(L('路边两件收藏可跳过。最后一个金环要亲手按 F 或点「完成」。','Both side pickups are optional. At the last ring press F or tap Finish.'))};
 }
 if(id.endsWith('-defense')){
   const m=defenseMaps[day];
   return {title:tx(m.finale),steps:[
    tx(L('点「推荐布防」放好三台设备，再点开始。也可以先选设备再点数字。','Tap Suggested setup to place three towers, then Start. Or pick tools and tap numbered pads.')),
    tx(L('每两轮换一段。第 3、5 轮开始前再点推荐布防，或拖塔到新亮圈。','Every two waves the route changes. Use Suggested setup before waves 3 and 5, or drag towers to lit pads.')),
    tx(L('守完六轮，等史莱姆到终点，按 F 或点收尾按钮，最后领取纪念品。','After six waves wait for arrival. Press F or tap the finish button, then collect the keepsake.'))],
    repair:tx(L('漏过五批就点「重试本轮」，再点推荐布防。前面的轮次保留。','After five misses tap Retry wave and use Suggested setup. Earlier waves are safe.')),
    optional:tx(L('支援亮起可点。波次中按 F 或点增幅可临时强化一台设备。','Optional support lights up when available. Press F or tap Boost to power up one tower.'))};
 }
 if(id.endsWith('-match')){
   return {title:tx(L('接通三段金框','Complete three stages')),steps:[
    tx(L('开局依次点 ① 和 ②，或把第一格拖到第二格。让三枚同色连线穿过金框。','Tap ① then ② or drag one to the other. Match three in a line through gold frames.')),
    tx(januaryMatches[day]?.rules??L('消去黄铜水标上的凝露，让船通过三段水闸。','Clear the brass markers to sail through all three locks.')),
    tx(L('第三段完成后点「查看通关纪念品」。','Tap the keepsake button after the third stage.'))],
    repair:tx(L('点「提示一步」看当前可换的两格。步数用完就点「从本段再试」。','Tap Hint for a working pair. If out of moves, retry this stage.')),
    optional:tx(L('重排花一步，继续冲分可跳过。','Shuffling costs one move. The encore is optional.'))};
 }
}
