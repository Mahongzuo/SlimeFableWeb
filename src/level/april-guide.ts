import {L,tx} from '../i18n/locale';
import type {GateGuide} from '../../content/gate-help';
import type {AbilitySpec} from '../../content/levels/types';
import {elementShortcut} from '../slime/elements';
import {elementNames} from '../../content/ability';
import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {rpgConfigFor} from '../templates/january-rpg';
import {januaryMatches} from '../templates/january-match';

export const sayApril=(zh:string,en:string)=>tx(L(zh,en));
const t=sayApril;
export function elementLabel(i:number){
 return elementShortcut(i)+' '+t(elementNames[i],['Water','Wind','Fire','Volt','Shade','Matter'][i]);
}
export function workshopSteps(s:AbilitySpec){
 const e=elementLabel(s.element);
 switch(s.mode){
 case 'circuit':return [
   t('在起点选 '+elementLabel((s.element+1)%6)+'，按 F。','At the start select '+elementLabel((s.element+1)%6)+' and press F.'),
   t('到远端选 '+e+'，摊开 C 后按 F。','At the far ring select '+e+', flatten with C, then press F.')];
 case 'combo':return [
   t('靠近木靶，选 '+e+'，按 J 击中。','Approach the target, select '+e+' and hit with J.'),
   t('再用 '+e+' 按 J 命中一次，不限间隔。','Land another J hit with '+e+'. Take your time.')];
 case 'relay':return [
   t('在起点按 G 投向远岸铜盘。','Press G at the start to cast to the far plate.'),
   t('沿中央桥过岸，到金环选 '+e+'，按 F。','Cross the middle bridge. Select '+e+' at the ring and press F.'),
   t('按 X 回收分身。','Press X to recall your clone.')];
 case 'climb':return [
   t('沿正面一直按 W 或点台顶，贴墙爬上去。','Hold W against the front wall or tap the top to climb.'),
   t('站在台顶金环，选 '+e+'，按 F。','In the upper ring select '+e+' and press F.')];
 case 'tide':return [
   t('起点选 '+elementLabel(1)+'，按 F 校准。','Select '+elementLabel(1)+' at the start and press F.'),
   t('切到 '+elementLabel(0)+'，游过第一枚浮标。','Select '+elementLabel(0)+' and swim to buoy 1.'),
   t('保持水属性，游过第二枚浮标。','Stay in Water and swim to buoy 2.'),
   t('用水属性到远岸金环按 F。','Press F in the far ring with Water.')];
 case 'duet':return [
   t('按 G 投中铜盘，等亮灯。','Press G to light a plate. Wait for contact.'),
   t('已自动换靶，再按 G 点亮另一只。','The aim has switched. Press G again.'),
   t('双灯亮时沿金点踩满三枚花印。','With both plates lit, follow the dots to all three flowers.')];
 }
}
export function springGuide(id:string):GateGuide|undefined{
 if(!id.startsWith('04'))return;
 const day=id.slice(0,4),mode=modeById(id),s=levels[id];
 const title=mode?.title??s?.title;
 if(!title)return;
 const walk=t('点金点上方的纸签靠近，再点执行。也可用 WASD 和动作图标。','Tap a paper tag to approach and again to act. Or use WASD and the action icons.');
 const optional=t('用时和无失误纪录不影响通关。','Time and a clean run are optional.');
 if(s?.template==='atlas')return {title,steps:[
   t('自动前进。按 A、D 或点左右键对准提示的道。分岔任选一侧。','Run automatically. Use A/D or the arrow buttons to line up. At a fork choose either side.'),
   t('横栏按空格或点弹跳。低门按 C 或点摊开，过门后再按一次收身。','Jump with Space or Jump at bars. Press C or Flatten at low gates. Press again to rise.'),
   t('通过全部机关后按 Enter 或点击终点卡片上的动作。','After all gates press Enter or tap the finish card action.')],
   repair:t('门前会等你。先换道，再照提示跳或摊开。按住 S 或点慢行可以减速。','The gate waits. Line up first, then jump or flatten. Hold S or tap Slow to slow down.'),
   optional:t('菱晶、用时和零重试都是额外挑战。','Gems, speed and a clean run are optional.')};
 if(s?.template==='ability'&&'mode' in s)return {title,steps:[
   walk+t(' 数字键或头像切属性。',' Use numbers or portraits to change elements.'),
   ...workshopSteps(s),t('机关完成后，到终点金环再按一次 F。','Once ready, press F at the final ring to finish.')],
   repair:s.mode==='relay'||s.mode==='duet'?t('投偏按 X 回收，等分身回来再投。过桥前不要收。','Recall with X and wait before recasting. Keep the bridge lit until you cross.'):
   t('跟着金点走，核对属性数字。没触发就站稳再按一次。','Follow the dots. Check the element number, stand still and try again.'),optional};
 if(mode?.kind==='defense')return {title,steps:[
   t('点推荐布防，或选设备再按 1–6 或点数字部署。蓝色近攻，绿色减速。','Tap Suggested layout or choose a tower and tap a pad or press 1–6. Blue works up close. Green slows.'),
   t('点击开始。看金点的来向，每轮前可更新推荐或拖塔到空位。支援亮起时可点。','Start the wave. Follow the gold dots. Refresh the layout or drag towers to free pads between waves. Tap support when lit.'),
   t('守住六轮，点击底部的收尾动作，等演出结束再领纪念品。','After six waves tap the finish action below. Claim the souvenir after the show.')],
   repair:t('漏过五批只重试这轮，点推荐布防再开。','After five misses, retry this wave. Apply the suggested layout first.'),
   optional:t('不用支援和零失误是额外挑战。','No support and no misses are optional.')};
 if(mode?.kind==='match')return {title,steps:[
   t('连点两个相邻格或滑动交换，横竖三个同色即可消除。','Tap two neighbors or swipe to line up three of a color.'),
   tx(januaryMatches[day]!.rules),
   t('清空三幕金框，点查看通关纪念品。','Clear the gold targets in all three scenes and tap to view your souvenir.')],
   repair:t('点提示一步，依次点标有 1、2 的格子。步数用完只重试本幕。','Tap Hint, then 1 and 2. If you run out of moves retry this scene.'),
   optional:t('继续冲分和特殊连消都是可选的。','Extra scoring and special combos are optional.')};
 if(mode?.kind==='skirmish')return {title,steps:[
   t('点纸签靠近或操作。在入口按 G 或点投射。自动瞄准亮靶，Q 可以换靶。','Tap tags to approach or act. At the entrance press G or tap Cast. Aim locks onto a lit target. Q switches targets.'),
   t('用 WASD 或方向按钮先走到左路或右路，沿路向前。按 G 依次点亮两侧和尽头。','Use WASD or the arrow pad to take either side path forward. Press G to light both sides and the last target.'),
   t('沿侧路走到尽头再转向中央，在终点按 F 或点互动。','Follow the side path to the end, turn to the middle and press F or tap Interact.')],
   repair:t('分身满了按 X 回收。落水后已亮的靶保留，沿金点绕开中央缺口。','Recall with X when full. Lit targets stay lit after a fall. Follow the dots around the gap.'),
   optional:t('青环附近按 R 留守可减缓靶速。走两条路和零受击可选。','Press R near the teal ring to slow targets. Both paths and a clean run are optional.')};
 if(mode?.kind==='rpg'){
   const {arena}=rpgConfigFor(day);
   return {title,steps:[walk,t('在热身圈按 C 或跳一下，按 F。再选左或右圈按 F。','Flatten with C or jump in the warm-up circle. Press F, then choose either side and press F.'),
    arena==='stage'?t('左路走平地，右路从台阶上高台，直走下坡再转弯。亮圈内等金段，左路按住 C 再按 J，右路跳起按 J。','Take the flat left path or use the right stairs and go down the ramp before turning. Wait for gold in the ring. On the left hold C then J. On the right jump then J.'):
    arena==='field'?t('到亮圈，等金段。左路按 Shift 闪避，右路按 J。','In the lit circle wait for gold. Left path, dash with Shift. Right path, press J.'):
    t('沿金点到空侧亮圈，进入金段后按 J。','Follow the dots to the free side. Press J in the gold window.'),
    t('每次成功再找下一圈。最后走到远端按 F。','Follow each new circle, then press F in the far ring.')],
    repair:t('金段会等你。先站稳再出手，体力耗尽从本轮继续。','The gold window waits. Get in position first. Retry this round if health runs out.'),optional:t('只需一条路线，另一条留给下次。','One route is enough. Try the other on a replay.')};
 }
}
