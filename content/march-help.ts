import {exhibits,marchModels} from './march-stages';
import {how,tr,marchSteps} from '../src/templates/march-stage';
import {isPressMatch,januaryMatches} from '../src/templates/january-match';
import {L,tx} from '../src/i18n/locale';
import type {GateGuide} from './gate-help';

export function marchGuide(id:string):GateGuide|undefined {
 if(!marchModels[id])return;
 if(id.endsWith('-defense'))return {
  title:tx(L('守住三段路线','Guard three sections')),
  steps:[
   tx(L('点「推荐布防」放好三台，再点开始。手动可先选蓝台点 1，再选绿台点 2。','Tap Suggested setup to place three towers, then Start. Or place blue at 1 and green at 2.')),
   tx(L('每两轮换一段。跟着亮圈从 1、2 到 3、4，再到 5、6。重新点推荐或拖塔到空位。支援按钮显示可处理数量，亮起时点它。','Every two waves move from pads 1 and 2 to 3 and 4, then 5 and 6. Use the suggestion again or drag towers to free pads. Tap support when its hit count lights up.')),
   tx(L('第六轮结束等史莱姆到终点，按 F 或点右下角的收尾按钮。演出后点领取纪念品。','After wave six, wait for the slime at the finish. Press F or tap the final action, then collect your keepsake.'))],
  repair:tx(L('累计漏掉五批可重试本轮。改用推荐布防，按 F 增幅史莱姆所在的塔。','After five leaks, retry the current wave. Use the suggestion and press F to boost the occupied tower.')),
  optional:tx(L('零漏过和不使用支援都是额外挑战。','Perfect service and no support are optional.'))
 };
 if(id.endsWith('-match')){
  const board=januaryMatches[id.slice(0,4)];
  return {title:tx(L('完成三段金框','Clear three sets of gold frames')),
   steps:[tx(L('先点 ① 再点 ②，或拖到相邻格。三个同色连成线就能消除。','Tap ① then ② or drag to a neighbor. Match three of one color.')),
    isPressMatch(board)?tx(L('双框有方向。第一个目标要竖消，第二个要横消。看格内方向符号，可分两次完成。','Clear the first marked cell vertically and the second horizontally. Follow the arrows. Separate moves count.')):
    tx(L('消除经过金框的凝露。有两框时可以分开消。连不上就先在旁边换色。','Clear through the gold frames. Two targets may be cleared separately. Make room nearby if necessary.')),
    tx(L('亲手换掉第三段最后的金框就通关。点「查看通关纪念品」收尾。','Swap to clear the last frame in stage three. Open the keepsake to finish.'))],
   repair:tx(L('点「提示一步」看可交换的两格。步数用完点「从本段再试」。','Tap Hint for a legal swap. Retry this stage if you run out of moves.')),
   optional:tx(L('余步、双框同消和冲分都不影响通关。','Spare moves, double hits and bonus play are optional.'))};
 }
 const gate=exhibits[id].gate;
 return {title:tx(L('跟随金环完成这一页','Follow the gold ring')),
  steps:[tx(L('点「前往」走进金环，再点同一个标记操作。也可用 WASD 移动，按标记上的键。','Tap Go to reach the ring, then tap the marker again to act. Or use WASD and the indicated key.')),
   ...marchSteps(id).map(([move,zh,en],i)=>tx(L(zh,en))+' · '+(gate===5&&i===3?tx(L('按 G 命中最后一靶，分身留在原处。','Press G for the last target. The clone stays there.')):tr(how[move])))],
  repair:gate===5?tx(L('站在金环投向红靶。落空就停稳再按 G，前面的靶仍然亮着。','Cast from the gold ring to the red target. Stand still and retry G. Earlier hits stay lit.')):
   gate===6?tx(L('白针错过绿段就等下一拍，绿段会放宽。中途看手帐提示换动作，再接第二拍。','Wait for the wider green zone if you miss. Follow the journal for the middle move, then hit the second beat.')):
   tx(L('点「前往金环」回到当前圈。待身体落稳再按提示键，已经点亮的环会保留。','Tap Go to ring. Let the slime settle before acting. Lit rings stay lit.')),
  optional:tx(L('左右两颗星和无失误记录都是可选的。','Side stars and a perfect run are optional.'))};
}
