import {juneRoute,label} from './june-book';
import {L,tx} from '../src/i18n/locale';
import {januaryMatches} from '../src/templates/january-match';
import type {GateGuide} from './gate-help';
const t=(zh:string,en:string)=>tx(L(zh,en));
export function juneGuide(id:string):GateGuide|undefined{
 if(!/^06(0[1-9]|[12]\d|30)-/.test(id))return;
 const day=id.slice(0,4);
 if(id.endsWith('-defense'))return {
   title:t('三段路线 · 六轮布防','Three lanes · Six waves'),
   steps:[t('先点「推荐布防」，或按图中亮圈放两座蓝台和一座绿台，再点开始。','Tap Suggested setup or place two blue towers and one green tower on the highlighted pads. Tap Start.'),
    t('看金点来向。蓝台在近处处理，绿台远程减速。设备自动工作，拖动旧塔到空位就能换防。','Follow the gold dots. Blue strikes nearby, green slows from a distance. Drag a tower to a free pad to move it.'),
    t('每轮结束看推荐位置，尤其第 3、5 轮前要换线。再点一次「推荐布防」即可迁塔。','Check positions after each wave. Before waves 3 and 5 use Suggested setup again to switch lanes.'),
    t('第六轮后等史莱姆落位，按 F 或点收尾按钮，等展物展开后领取纪念品。','After wave six wait for the slime to arrive. Press F or tap the finish button, then claim the keepsake.')],
   repair:t('漏过五次，点「重试本轮」再选推荐布防。之前通过的轮次保留。','After five misses tap Retry wave and choose Suggested setup. Earlier waves are safe.'),
   optional:t('可选挑战为零遗漏、不用支援。按 F 增幅或点全线协作都能帮忙。','Optional goals include a clean run and playing without support. F boosts a tower. Tap support to help the whole route.')};
 if(id.endsWith('-match')){
   const press=januaryMatches[day]?.mechanic==='press';
   return {title:t('三幕拼图 · 先看金框','Three scenes · Find the gold outlines'),
    steps:[t('先依次点 ① 和 ②，或把一格拖向相邻格。横向或竖向连成三枚同色。','Tap ① then ② or drag one tile onto its neighbor. Line up three of a color horizontally or vertically.'),
      press?t('↕ 要纵消穿过，↔ 要横消穿过。分别完成也可以。','Clear vertically through ↕ and horizontally through ↔. Separate moves work.'):
       t('让消除穿过金框。点一枚后，青边能交换，金边能推进目标。','Clear a line through each gold frame. Pick a tile. Mint edges mark swaps, gold edges advance the goal.'),
      t('每一幕都清完金框。第三幕完成后点「查看通关纪念品」。','Clear every gold target in all three scenes, then tap the keepsake button.')],
    repair:t('点「提示一步」看当前可换的两格。步数用完点「从本段再试」，保留前面各幕。','Tap Hint for a legal swap. Out of moves? Retry this stage. Earlier scenes are safe.'),
    optional:t('冲分和双格同时完成均为可选。','Extra scoring and clearing two targets together are optional.')};
 }
 const r=juneRoute(id);if(!r)return;
 const steps=[t('出生后点「前往」，或用 WASD 走进金环。纸签变绿时点一下，和按显示的键效果相同。','Tap Go or walk into the gold ring with WASD. Tap the green tab or press the key shown.')];
 if(r.gate===5)steps.push(t('左右两道各射两靶。站在金环按 G 自动瞄准，每组两次后按 X 回收。起手可按 Q 换边。','Cast G twice from each of two lanes. Aim is automatic. Press X after each pair. Q swaps your starting lane.'));
 if(r.gate===6)steps.push(t('默认 C 摊开格挡，也可在第一步按 Q 改为空格跃击。每次防守或跃击后按 J 敲击训练偶。','Block with C or use Q before starting to switch to a Space jump hit. Follow each block or jump hit with J.'));
 steps.push(t('按顺序完成纸签上的动作，每次跟随新金环。','Follow the new ring after each action. Use this order.')+' '+r.actions.slice(0,-1).map(label).join(' → '));
 if(r.actions.includes('T'))steps.push(t('对准刻度时按一次 F，按早了会自动等到绿区。','Press F once to align. An early press waits for the green band.'));
 steps.push(t('最后走进展物前的金环，点「收尾 F」或按 F，等展物展开。','Enter the last ring in front of the exhibit. Tap Finish F or press F to reveal it.'));
 return {title:t('初夏手帐 · 第 ','Summer journal · Gate ')+r.gate+t(' 门',''),steps,
 repair:t('离环太远就再点「前往」。落下会回到起点，已完成的步骤保留。等下一张纸签出现再操作。','Tap Go again if out of reach. Falling returns you to the start with all steps kept. Wait for the next tab.'),
 optional:t('两侧星标、精准加分都不影响通关。','The two stars and precision bonuses are optional.')};
}
