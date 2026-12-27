import {maySkirmishSpecs} from '../src/templates/may-skirmish';
import {L,tx} from '../src/i18n/locale';
import {mayGates,mayVerb,type MayAction} from './may-six';
import type {GateGuide} from './gate-help';

export const sayMay=(zh:string,en:string)=>tx(L(zh,en));
export const commands:Record<MayAction,string>={jump:'Space',press:'C',beat:'J',cast:'G',dash:'Shift',water:'1',wind:'2',power:'4',choose:'Space / C',finish:'F'};
export function mayTip(a:MayAction){
 const t=sayMay;
 switch(a){
 case 'jump':return t('站进金环，按空格或点下方弹跳按钮。','In the ring, press Space or tap the jump action below.');
 case 'press':return t('按 C 或点下方按钮摊开，亮起就能走。','Press C or tap the button below to flatten. Move on when the ring lights up.');
 case 'beat':return t('白针进绿格时按 J 或点下方按钮。早一点也能接住。','Press J or tap the action when the needle turns green. Early taps wait for the beat.');
 case 'cast':return t('按 G 或点下方按钮投分身，自动瞄准远处灯芯。','Press G or tap the action below. The clone aims at the beacon for you.');
 case 'dash':return t('按 Shift 或点下方按钮，沿光轨滑到下一站。','Press Shift or tap the action to glide to the next stop.');
 case 'choose':return t('空格弹跳走左路，C 摊开走右路。任选一条。','Jump with Space for the left path or flatten with C for the right. Pick one.');
 case 'finish':return t('在最后的金环按 F 或点下方金色按钮。','In the last ring press F or tap the gold button below.');
 default:return t('在金环按数字或点下方元素按钮。','In the ring press the number or tap the element below.');
 }
}
export function mayStep(id:string,i:number){
 const spec=mayGates[id]!,a=spec.actions[i];
 if(spec.gate===5&&a==='cast'){
   const lamp=spec.actions.slice(0,i).filter(k=>k==='cast').length;
   return tx(maySkirmishSpecs[spec.day].names[lamp])+'  '+(lamp+1)+'/4';
 }
 return sayMay(...mayVerb(spec,a));
}
export function mayGuide(id:string):GateGuide|undefined{
 const s=mayGates[id];if(!s)return;
 const t=sayMay;
 if(s.gate===3)return {title:t('六轮护送','Six waves'),steps:[
 t('点「推荐布防」在亮圈放好设备，再点开始。也可选工具后点数字。','Tap Suggested setup to fill the lit pads, then start. Or choose a tool and tap a numbered pad.'),
 t('每两轮换路，整备时重新点推荐布防，或把旧塔拖到亮圈。蓝塔近距处理，绿塔远距减速。','The route changes every two waves. Apply the suggestion again or drag towers to the lit pads. Blue serves nearby, green slows from afar.'),
 t('六轮结束，等史莱姆站稳，按 F 或点金色按钮，再领取纪念品。','After wave six wait for the slime to arrive. Press F or tap the gold button, then claim the keepsake.')],
 repair:t('漏掉五批只重试这一轮。先换到亮圈，再开波。','After five misses retry just this wave. Cover the lit pads before starting.'),
 optional:t('支援、增幅和零失误均可选。','Support, boosts and perfect play are optional.')};
 if(s.gate===4)return {title:t('三段金框','Three sets of gold frames'),steps:[
 t('点开始，再按 1、2 顺序点棋盘上的两个标记，也可拖动交换。','Tap Start, then the tiles marked 1 and 2, or drag to swap.'),
 t('消除穿过金框的三枚同色。带方向的框按箭头横消或竖消。选中棋子后，金边邻格能推进目标。','Match three through a gold frame. Follow any arrows for horizontal or vertical lines. Gold neighbors advance the goal.'),
 t('完成三段后点「查看通关纪念品」。','Finish all three stages, then view the keepsake.')],
 repair:t('点提示一步重新标出两格。步数用完可从本段重试。','Tap Hint to mark the pair again. If out of moves, retry this stage.'),
 optional:t('加演冲分和复玩印记均可选。','Encore and replay stamps are optional.')};
 return {title:t('五月行动手帐','May field notes'),steps:[
 t('从近处出发。点「前往」自动走到金环，再点标记或底部动作。键盘用 WASD。','Start near the front. Tap Go to walk to a ring, then tap the marker or the action below. Move with WASD.'),
 ...s.actions.map((a,i)=>mayStep(id,i)+' · '+commands[a]+'　'+(s.gate===5&&a==='cast'&&i>0?
   t('到下一圈按 G。灯芯变青，继续前进。','At the next ring press G. Move on when the beacon turns mint.'):mayTip(a)))],
 repair:t('走偏就再点「前往」。投空可重投，节拍会循环，亮起的印记一直保留。','Tap Go to return. Cast again if you miss. Beats repeat and completed stamps stay lit.'),
 optional:s.gate===6?t('正拍回击计星。另一路可在重玩时体验。','Return on the beat for a star. Try the other route on a replay.'):t('无失误和用时只记个人最佳。','Clean runs and times are optional records.')};
}
