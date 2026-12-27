import {februaryFields} from './february-field';
import {fields} from './january-field';
import {instructions} from '../src/templates/january-field';
import {januaryMatches} from '../src/templates/january-match';
import {defenseMaps} from '../src/templates/january-defense';
import {modeById} from './daily-modes';
import {levels} from './levels/registry';
import {L,tx} from '../src/i18n/locale';
import type {GateGuide} from './gate-help';

export function januaryGuide(id:string):GateGuide|undefined{
 const [day,kind]=id.split('-');
 if(!/^0[12]/.test(day))return;
 const field=(februaryFields[id]??fields[id]),m=modeById(id);
 const title=m?.title??levels[id]?.title??id;
 const optional=tx(L('两侧星标可跳起拾取。限时和零失误均为可选挑战。','Jump for the optional side stars. Speed and flawless runs are optional.'));
 if(field)return {title,optional,steps:[
    day.startsWith('02')?tx(L('从场地前沿出发。点纸签靠近，再点一次执行动作。也可以用 WASD 移动，按纸签上的键。','Start at the near edge. Tap the paper tab to move, then tap again to act. Or use WASD and the indicated key.')):tx(L('从前沿出发，用 WASD 或点地面移动。点金环标记靠近，再按提示操作。','Start at the near edge. Use WASD or tap the floor. Tap a marker to approach, then use the indicated action.')),
    ...(field.gate===5?[tx(L('首投前按 Q 换边，另一侧会变成接应座。两条路线可分别记录。','Press Q before casting to switch sides. Each opening route is recorded.'))]:[]),
    ...field.steps.map(([key,zh,en])=>tx(L(zh,en))+' · '+(day.startsWith('02')&&key==='cast'?
      tx(L('在投射位等白针进入绿段，按 G 或点标记投第二团。','Wait for green in range, then press G or tap the marker to cast again.')):
      day.startsWith('02')&&key==='finish'?tx(L('走进终点亮圈，按 F 或点「收尾」完成。','Enter the final ring. Press F or tap Finish.')):
      tx(L(...instructions[key]))))
   ],repair:day.startsWith('02')?tx(L('点纸签可回到合适的位置。错过绿段就等下一圈，按 C 收身再跳。跌落后前面的步骤仍然有效。','Tap the tab to get back in range. Wait for green to return. Press C to stand before jumping. Falls keep your progress.')):tx(L('错过绿段就等下一圈。离铜座太近时退开两步再投。摊开会影响起跳，再按 C 收身。掉落后已完成的步骤保留。','Wait for the next green window. Step back before casting. Press C again to stand before jumping. A fall preserves completed steps.'))};
 if(day<'0111')return;
 if(kind==='match'){
   const board=januaryMatches[day]!;
   return {title,steps:[tx(L('点一枚凝露，再点亮边邻格，或拖动一格。三枚同色相连即可消除。','Select a piece and tap a lit neighbour or drag one space. Align three of the same colour.')),
     ...(day.startsWith('02')?[tx(L('点「提示一步」，再依次点 ① 和 ②。每过一段会换一组金框。','Tap Hint, then tap ① and ② in order. Each stage has new gold targets.'))]:[]),
     tx(board.rules),...board.stages.slice(0,3).map((v,i)=>(i+1)+' · '+tx(v)),
     tx(L('完成三段后查看纪念品，也可以用余步加演。','After all three stages, view the keepsake or play an encore.'))],
    repair:tx(L('打开完整走法看当前可交换格。步数用尽可以重试本段。','Expand the walk-through to see a legal swap. Retry this stage if you run out of moves.')),
    optional:tx(L('余步和双目标记录不影响通关。','Spare moves and double hits are optional.'))};
 }
 if(kind==='defense'){
   const map=defenseMaps[day];
   if(day.startsWith('02'))return {title,steps:[
     tx(L('点「推荐布防」，再点「开始第 1 轮」。设备会自动照顾沿路的目标。','Tap Suggested setup, then Start wave 1. Towers handle passing targets automatically.')),
     tx(L('每轮结束后点开始。第 3、5 轮会换线，开始前再点一次「推荐布防」。','Start each new wave. Before waves 3 and 5 tap Suggested setup again for the new lane.')),
     tx(L('想自己布防时，先在 1、2 号位放一水一风。换线后移到 3、4，再到 5、6。','For manual play, place water on 1 and wind on 2. Move them to 3 and 4, then 5 and 6.')),
     tx(L('守完六轮，等史莱姆到达终点，按 F 或点收尾按钮。动画结束后点亮起的按钮领取纪念品。','After wave six wait for the slime to arrive. Press F or tap Finish. Claim the keepsake when the button lights up.'))],
     repair:tx(L('漏过五个就点重试本轮，重新推荐布防。已完成的轮次保留。','After five misses retry this wave and use Suggested setup again. Earlier waves stay complete.')),
     optional:tx(map.clean)+' · '+tx(L('零失误、手动布防和增幅都不影响通关。','A perfect run, manual placement and boosts are optional.'))};
   return {title,steps:[tx(L('先在 1、2 号位各放一台近距水台和远距风台，点开始。','Place a water tower on 1 and a wind tower on 2, then start.')),
     tx(m!.choice),tx(L('每两轮拖动塔换防，先到 3、4，再到 5、6。史莱姆落位后按 F 增幅。','Drag towers to 3 and 4 after two waves, then 5 and 6. Press F after arrival to boost.')),
     tx(L('守完六轮，等史莱姆抵达终点，按 F 或点收尾按钮，再领取纪念品。','After six waves wait for the slime at the exit. Press F or tap Finish, then claim the keepsake.'))],
     repair:tx(L('累计漏过五次可重试本轮。换防时留一台照顾旧路线。','Retry the wave after five misses. Keep one tower watching the old lane.')),
     optional:tx(map.clean)+' · '+tx(L('不用支援为可选挑战。','Skipping support is optional.'))};
 }
}
