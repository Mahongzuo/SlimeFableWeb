import {julyPage,moves} from './july-book';
import type {GateGuide} from './gate-help';
import {januaryMatches} from '../src/templates/january-match';
import {defenseMaps} from '../src/templates/january-defense';
import {L,tx} from '../src/i18n/locale';

export function julyGuide(id:string,guard=false):GateGuide|undefined{
 if(!id.startsWith('07'))return;
 const day=id.slice(0,4);
 const say=(a:string,b:string)=>tx(L(a,b));
 if(id.endsWith('-defense')){
   const map=defenseMaps[day];if(!map)return;
   return {title:say('沿金点守住三段路','Follow the gold trail'),steps:[
     say('点「推荐布防」放两水一风，再点开始。手动布置时，蓝台管近处，绿台减速。','Tap Suggested setup for two water towers and one wind tower, then Start. Blue works nearby. Green slows traffic.'),
     say('金点预告来向。每两轮换一段，推荐按钮重新亮起时再点一次。','Gold dots show the route. Every two waves the route changes. Use Suggested setup again when lit.'),
     say('波次中可拖塔到空位。到位后按 F 增幅，也可点带数字的支援。','Drag a tower to an empty pad. Press F on arrival to boost it or tap support when a count appears.'),
     say('完成六轮，等史莱姆到终点，按 F 或点「'+map.finale+'」，演出后领取纪念品。','After six waves, wait for the slime to arrive. Press F or tap the finish button, then claim your keepsake.')],
     repair:say('漏过五次时点「重试本轮」，重新推荐布防。前几轮保留。','After five misses, retry this wave and use Suggested setup. Earlier waves are safe.'),
     optional:say('零遗漏、无支援是额外挑战。','No misses and no support are optional challenges.')};
 }
 if(id.endsWith('-match')){
   const board=januaryMatches[day];if(!board)return;
   return {title:say('交换两格，点亮三段','Swap to restore three scenes'),steps:[
     say('点相邻两格或拖一格，让三枚同色穿过金框。也可按提示依次点 ① 和 ②。','Tap adjacent tiles or drag one space to match three across a gold frame. You can follow ① and ②.'),
     board.mechanic==='press'?say('两个框方向不同。让竖线穿过「'+board.pressLabels![0]+'」，横线穿过「'+board.pressLabels![1]+'」。','Use a vertical match through the first target and a horizontal match through the second.'):
     say('点一格后，金边邻格能推进目标，青边邻格能消除。没有金边时先腾位置。','After picking a tile, gold neighbors advance the goal and mint neighbors make a match. Clear space if there is no gold.'),
     say('清完全部金框自动进入下一段。三段完成后点「查看通关纪念品」。','Clear all frames to advance. After three stages, tap the keepsake button.')],
     repair:say('点「提示一步」看示范。步数用完点「从本段再试」，已完成的段落保留。','Tap Hint for a demonstration. If you run out of moves, retry the current stage.'),
     optional:say('继续冲分和连消奖章都可跳过。','Extra scoring and chain medals are optional.')};
 }
 const page=julyPage(id,guard);if(!page)return;
 return {title:say('七月手帐 · 亮环路线','July journal · Follow the light'),
   steps:[say('从场地前方出发。点「前往」自动走到亮环，再点同一标记操作。键盘用 WASD 移动。','Start at the front. Tap Go to reach the ring, then tap the same marker to act. Move with WASD on a keyboard.'),
     ...page.actions.map((a,i)=>say(page.steps[i][0],page.steps[i][1])+' · '+say(moves[a][3],moves[a][4]))],
   repair:say('跟着金点回到当前亮环。没赶上绿段就等下一圈，投空等标记恢复后再投。掉下去会回到起点，已亮的灯保留。','Follow the gold dots back. Wait for green again or recast when the marker returns. A fall sends you back to the start with lit lamps intact.'),
   optional:say('两边的金星可用空格或「弹跳」摘取，不影响通关。','Jump with Space or the Jump button for two optional stars.')+
   (page.gate>=5?say('开场可按 Q 或点切换按钮换路线。','Press Q or tap the route button at the start to switch paths.'):'')};
}
