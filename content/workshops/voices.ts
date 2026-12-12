import {activity,type Worker} from './index';
type Line=[string,string];
const outcomes:Record<string,Line>={
  roof:['屋顶抬起来以后，柱子排成了几行？绕到侧面就看得清了。','With the roof lifted, how many rows of posts can you count? Look from the side.'],
  bridge:['桥面边缘已经露出来了。把视线放低，再看接缝。','The deck edges are exposed now. Lower your eye to the joint.'],
  doll:['看里面这只轮子。快一齿，它就会多走一步。','Watch that wheel inside. One extra tooth means one extra step.'],
  photo:['先记住那条屋檐的斜线。你换个位置，它就会靠近窗框。','Remember the slant of the eaves. Move, and it approaches the window frame.'],
  fossil:['这道弯纹还在往旁边延伸。你刚转过的那一面最值得再看。','That curved line continues into the next piece. Look again at the face you turned.'],
  garden:['你在低处看到的是墙边。从另一扇窗望出去，山和殿角会进来。','From low down, you saw the wall. Another window brings in the hill and the eaves.'],
  aquarium:['挡板挪开一点，反光就越过了壳口。你能看见伸出来的腕了吗？','Move the shade a little and the glare leaves the shell opening. Can you see the arms?'],
  lamps:['桥上和岸上的灯没有移动。你换了位置，两点光就分开了。','The lights stayed still. They separated when you changed your position.'],
  print:['纸边和字的方向对上了。试印时看笔画里有没有空白。','The paper now lines up with the type. Watch for gaps in the strokes on the proof.'],
  silk:['先留一片原色。绷架转过来，才好看出下一道颜色该落在哪里。','Leave one patch of the original colour. Turn the frame to judge where the next colour belongs.'],
  loom:['这一行纬线已经露头了。顺着它找下一处交叉。','The weft is showing on this row. Follow it to the next crossing.'],
  gauge:['水线碰到第一道刻度了。把两处读数放在一起看看。','The water reaches the first mark. Compare the two readings.'],
  shade:['把伞面转向光，那点漏光就会跑进你的视线里。','Turn the canopy to the light and the pinhole comes into view.'],
  sight:['留意前端和远景是不是在同一条线上。','Check whether the near tip lines up with the distant view.'],
  circuit:['看看铜线的两端。它们接上以后，空隙就消失了。','Look at the two ends of the copper line. The gap vanishes when they meet.'],
  glass:['先看玻璃边缘，再看投下来的色块。两边都合上才算齐。','Look at the glass edge, then at the patch of colour below. Both should meet.'],
  signal:['转到背光的一面再看一次，信号板还醒目吗？','Check again from the shaded side. Is the signal still clear?'],
  disc:['从第一段的落点接下去，让第二段回答它。','Carry on from the end of the first phrase. Let the second one answer.'],
  neon:['看转角那一段。补上它，整条线才连起来。','Look at the bend. Fit that section to join up the whole outline.'],
  film:['闭眼听一拍，再看下一格的动作有没有接上。','Listen for a beat, then see whether the movement continues into the next frame.'],
  brake:['坡上的车要等你收住手才会停，留意轮边的线。','The car on the slope stops when you steady your hand. Watch the line beside the wheel.'],
  ramp:['两边的高度有一点差别，把板沿调到同一水平。','The edges differ in height. Bring the ramp level with the landing.'],
  light:['让光贴着表面走，浅纹的影子会先出现。','Let the light skim the surface. The shallow marks cast the first shadows.'],
  mosaic:['这块的边合上了，再看看转角的纹路有没有接住。','That edge fits. Now see whether the pattern runs around the corner.'],
  terrain:['高处看得见层次，低处才能对准断面。两个位置都记下来。','Height reveals the layers. From below you can align the section. Record both views.'],
  pot:['不要只看断口，器腹的弧线也要连得上。','Look beyond the break. The curve of the vessel should continue across it.'],
  clock:['从侧面看针尖和刻度，正面的小误差就显出来了。','Sight along the hand and its mark. A small error becomes easier to see.'],
  mask:['把中线留在眼前，两侧的线才容易相互呼应。','Keep the centre line in sight to balance the marks on either side.'],
  paper:['先沿折痕展开一层，另一边藏着它的对称形。','Open one fold first. Its reflection is hidden on the other side.'],
  mirror:['水面的形在动，岸上的轮廓没有动。先对准岸线。','The reflection moves, the outline on land stays still. Use the shore first.'],
  wind:['看两条布带偏向哪一边，再换一个角度核对。','See which way both ribbons lean. Check again from a different angle.'],
  tracks:['你找到了一枚足迹。跟下一枚比较方向和间距。','You found one print. Compare its direction and spacing with the next.'],
  shadow:['转过侧脸试试，轮廓完整时才看得出是谁。','Try the profile. A complete silhouette makes the figure recognisable.'],
};
export function reply(p:Worker,stage:number):Line{
  const a=activity(p),action=a.steps[Math.min(2,stage)],last=a.steps[Math.max(0,stage-1)];
  if(stage===3)return ['上回的作品留在'+a.title[0]+'了。你可以换个角度再试。','Your piece is still at the '+a.title[1]+'. Try another angle.'];
  if(stage&&outcomes[p.work])return outcomes[p.work];
  if(stage)return ['刚才你做了「'+last[0]+'」。保留这个位置，下一手是「'+action[0]+'」。','You finished “'+last[1]+'”. Keep that position for “'+action[1]+'”.'];
  return outcomes[p.work]??['我手边这件是'+a.title[0]+'。来，先试试「'+action[0]+'」。','Here is the '+a.title[1]+'. Give the first operation a try: '+action[1]+'.'];
}
