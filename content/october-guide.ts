import {levels} from './levels/registry';
import {modeById} from './daily-modes';
import {rpgConfigFor} from '../src/templates/january-rpg';
import {januaryMatches} from '../src/templates/january-match';
import {RITE_ELEMENT} from '../src/templates/folio';
import {elementShortcut} from '../src/slime/elements';
import {L,tx} from '../src/i18n/locale';
import type {GateGuide} from './gate-help';

export function octoberGuide(id:string):GateGuide|undefined{
 if(!id.startsWith('10')||id==='1021-rpg')return;
 const day=id.slice(0,4),story=levels[id],mode=modeById(id);
 const t=(zh:string,en:string)=>tx(L(zh,en));
 const page=(steps:string[],repair:string,optional?:string)=>({title:tx((mode??story).title),steps,repair,optional});
 const follow=t('从出生点按 WASD 移动，或点「跟上」/ 按 T 走一段。每次停下看下一条提示。','Use WASD, or tap Follow / press T for one leg. Check the note at each stop.');
 const rescue=t('用 WASD 接管方向，贴住台边按空格跳上去。走偏了再点跟上。','Use WASD to steer, jump at the edge with Space, or tap Follow to get back on course.');
 const bonus=t('信物和计时只影响额外记录。','Tokens and time are bonus records.');
 if(story?.template==='runner')return page([follow,t('沿红旗跑。胡同跳木箱，靠屋脊中线起跳跨空隙。','Follow the flags. Jump the crates, then leap gaps along the roof ridge.'),t('穿过长街，走正中金水桥，跳上旗杆台座升旗。','Cross the avenue and the center bridge. Jump onto the flagpole base to raise the flag.')],rescue,t('收齐小旗可得纪念品。','Collect all flags for the keepsake.'));
 if(story?.template==='folio'&&'rite' in story){
   const key=elementShortcut(RITE_ELEMENT[story.rite]);
   return page([follow,t('按左、右、左走三座石台，按 '+key+' 或点换属性。','Visit the left, right and left stands. Press '+key+' or tap Switch.'),
    t('双环重合按 F 或点点亮。提前按可蓄力，站稳等它自动点亮。','Press F or tap Light as the rings align. Press early to charge and stay there.'),
    t('三处点亮后，沿桥登上中央石台，按 F 或点完成。','After three lights climb the central dais and press F or tap Finish.')],
    rescue,t('六枚银杏灯换纪念品。三次都在重合时按 F 另记成绩。','Six ginkgo lights earn a keepsake. Time all three presses for a flawless record.'));
 }
 if(story?.template==='chronicle'&&'mode' in story){
   const finish=t('回到尽头主台，按 F 或点完成。','Reach the dais at the far end. Press F or tap Finish.');
   if(story.mode==='gather')return page([follow,t('碰到金点下的信物。走过庭院、台阶和水渠，收齐五枚。','Touch each marked token. Collect all five around the court, steps and canal.'),finish],rescue);
   if(story.mode==='relay')return page([follow,t('站到岸边，按 G 或点投分身。铜盘压下后走中间木桥。','At the bank press G or tap Cast. Cross the middle bridge once the pad sinks.'),
    t('先到左柱按 '+elementShortcut(story.element)+'，再到右柱按 '+elementShortcut((story.element+1)%6)+'。每次换完属性都按 F 或点点亮。','Use '+elementShortcut(story.element)+' at the left pillar, then '+elementShortcut((story.element+1)%6)+' at the right. Press F or tap Light after each switch.'),finish],
    t('桥没升起就走近岸边重投，过桥前别回收。','If the bridge stays down, move to the bank and cast again. Leave the clone until you cross.'),bonus);
   return page([follow,story.mode==='glide'?t('从高台起跳，空中再按空格滑翔。也可沿左侧栈道到对岸。','Jump from the deck and press Space again to glide, or take the left walkway.'):t('空格跳矮栏。低门前按住 C 摊开，或绕左侧。','Jump hurdles with Space. Hold C under the gate or go around the left.'),
    t('踏入尽头台上的金环，直接触发结尾。','Step into the last ring on the dais to finish.')],rescue,bonus);
 }
 if(!mode)return;
 if(mode.kind==='defense')return page([
   t('点推荐布防或在亮圈放设备，点开始第 1 轮。蓝台近攻，绿台减速。','Tap Suggested setup or place towers on lit pads. Start wave 1. Blue strikes nearby and green slows.'),
   t('看金点来向。每两轮换一段，重新点推荐布防，或拖塔到空位。','Watch the gold dots. Every two waves, use Suggested setup again or drag towers to empty pads.'),
   t('六轮后等史莱姆到位，按 F 或点收尾按钮，再领纪念品。','After wave 6 wait for the slime, then press F or tap the final action and claim the keepsake.')],
   t('失守点重试本轮。换好位置再开始，前几轮会保留。','Retry a lost wave. Rearrange before starting. Earlier waves are safe.'),
   t('选中设备落位后按 F 可增幅。支援和零遗漏均可选。','Press F after arrival to boost a tower. Support and a perfect run are optional.'));
 if(mode.kind==='match')return page([
    t('按 ① ② 依次点两格，也可以拖到相邻格。','Tap ① and ②, or drag one tile to its neighbour.'),
    januaryMatches[day]?.mechanic==='press'?t('按框内方向消除，竖线要纵消，横线要横消。十字可同时完成。','Clear vertically through vertical marks and horizontally through horizontal marks. A cross can clear both.'):t('让三个同色连成一线穿过金框。金边邻格推进目标，青边可消除。','Line up three through a gold frame. Gold neighbours advance the goal. Mint ones clear tiles.'),
    t('过三幕后点查看通关纪念品。','After three scenes tap the keepsake button.')],
    t('点提示一步或展开完整走法看当前棋盘。没步数就从本段再试。','Use Hint or expand the walkthrough for a live diagram. Retry the current scene if out of moves.'),t('继续冲分可选。','Encore is optional.'));
 if(id==='1021-skirmish')return page([
   t('到身边海图桌按 F 或点互动。左键投分身，或靠近后点鸣钟 / 按 G，等回响结束再按。','Press F or tap Interact at the chart table. Cast with the mouse or go near and tap Ring bell / press G. Repeat after each echo.'),
   t('上艉楼按 F 操作绞盘。镜头转到右舷近海，看见半面蓝旗时放桥。','Use F at the stern winch. Turn to near starboard and lower the bridge at the half blue flag.'),
   t('走跳板或下舱舷门到记录船。进记录室按 F 取图匣，用分身或鸣钟击退守卫。','Take the bridge or lower hatch to the log ship. Press F at the chart case. Use clones or the bell to clear the guardian.'),
   t('回原海图桌按 F。先点残页再点插槽，圆点接上排，菱形接下排。','Press F at the original table. Tap a piece then its slot. Circle above, diamond below.')],
   t('按 X 回收分身，失败可从检查点重试。','Recall with X. Retry from the checkpoint if defeated.'),t('航海日志可选。','The logbook is optional.'));
 if(mode.kind==='skirmish')return page([
   t('按 G 或点投分身，点亮入口靶。','Press G or tap Cast for the first target.'),
   t('跟金点先横移再进侧路。按 G 投中左右两靶，再投最后一靶。Q 可换目标。','Follow the dots sideways into either lane. Cast at both sides, then the last target. Q changes target.'),
   t('沿侧路走到底，转到中央金环按 F 或点完成。','Follow the lane to the end, turn to the middle ring and press F or tap Finish.')],
   t('按 X 或点回收，再投。掉下去保留亮靶，先回侧路再往前。','Press X or tap Recall to cast again. Lit targets survive falls. Return to a side lane.'),t('走遍两路、零受击可选。','Both lanes and no hits are optional.'));
 const arena=rpgConfigFor(day).arena;
 return page([t('点跟上金点或 WASD 进热身圈，点摊开或按 C，再按 F 确认。','Tap Follow dots or use WASD to enter the warm-up ring. Flatten with C then confirm with F.'),
   t('进左右任一圈按 F 选路线。去亮起的空侧，等白针进入亮段。','Press F in either side ring. Move to the lit side and wait for the needle to enter the bright band.'),
   arena==='stage'?t('左路摊开按 J。右路跳起，空中按 J。触屏先点摊开或弹跳，再点应招。','Left route, flatten then J. Right route, jump then J in the air. Tap the matching action buttons.'):arena==='field'?t('左路点闪避或按 Shift 冲线，右路按 J 或点应招。','Left route, tap Dash or press Shift. Right route, use J or tap the action button.'):t('站稳后点应招或按 J。','In the ring tap the action button or press J.'),
   t('最后跟到远端金环按 F 或点确认。','Reach the last gold ring. Press F or tap Confirm.')],
   t('出手时机会等你，失误可以再试。体力耗尽点回到检查点。','The opening waits for you. Try again or use the checkpoint when out of health.'),t('另一条路线留到下次挑战。','Try the other route on a replay.'));
}
