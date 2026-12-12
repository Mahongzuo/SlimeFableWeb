import { scenicCourses, type ScenicCourse } from './scenic-courses';
export type Words = [string, string];
export type XZ = [number, number];
export interface ClassicCourse {
  slug: string;
  key: string;
  title: Words;
  origin: XZ;
  approach: XZ;
  targets: XZ[];
  help: Words;
  recovery: Words;
}
// Offsets are in wedge-local metres. The approach is always outside the start circle.
export const classicCourses: ClassicCourse[] = [
  {slug:'japan', key:'koi-flower', title:['推一朵花','A flower for the koi'], origin:[998,214], approach:[-7,0], targets:[[1,0],[5,2.6],[10,-2.6],[14,0]],
   help:['游到粉花后面，用身体把它推过两片荷叶，送进对面锦鲤围成的圈。','Swim behind the pink flower and nudge it past the two leaves into the circle of koi.'],
   recovery:['花碰到荷叶会滑开。从侧面绕到花后再推。','The leaves shed the flower. Swim around it and push again.']},
  {slug:'egypt', key:'sand-cat', title:['沙地拓印','Sand cat stamp'], origin:[1441,103], approach:[-5,0],targets:[[5,0],[17,4],[26,2]],
   help:['沿沙台穿过两个木模。键鼠按住 C，触屏按住摊开；到圆模前松开，跳进去压出猫脸。','Hold C or Flatten while moving through both wooden moulds. Release and jump into the round stamp for the cat face.'],
   recovery:['看金圈找下一个模口，回到入口侧重新摊开即可。','Follow the gold ring. Return to the near side of a mould and flatten for another try.']},
  {slug:'iceland',key:'geyser-hop',title:['噗，上天了','Geyser hop'],origin:[1108,21],approach:[-5,0],targets:[[0,0],[3,1],[6,-1],[9,1]],
   help:['走上冒泡泉眼，按住 C 或摊开蓄压，水柱鼓起后松开。空中朝亮圈移动，连落三圈。','Hold C or Flatten over the bubbles. Release as the plume swells and steer into the lit ring. Land three times.'],
   recovery:['落偏后回到上一个冒泡的泉眼。蓄得越满，飞得越高。','Missed? Return to the bubbling vent. A longer hold launches you higher.']},
  {slug:'brazil',key:'coconut-goal',title:['果冻守门员','Jelly goalkeeper'],origin:[1250,46],approach:[-5,0],targets:[[0,0],[8,0]],
   help:['沿球门左右移动。按住 C 或摊开扩大身体，把三个椰子球挡回彩旗线外。','Move across the goal. Hold C or Flatten to widen your body and send three coconuts back beyond the flags.'],
   recovery:['漏球会自动补发，观察下一颗椰子的来路。','A missed ball is replaced. Watch which lane the next coconut rolls down.']},
  {slug:'usa',key:'river-run',title:['漂到岸上去','Ride the Colorado'],origin:[1599,84],approach:[0,6],targets:[[3,-8],[13,-12],[23,0]],
   help:['从沙洲下水，跟泡沫穿过两道浮标，再按空格或跳跃从水里跳上沙洲。','Enter the current from the sandbar, swim through both buoy gates, then use Space or Jump to leap onto the sand.'],
   recovery:['漂过浮标时靠近回流，会回到漏过的门前；最后一跳可从岸边再试。','An eddy returns you upstream of a missed gate. Swim back to the bank to retry the final jump.']},
  {slug:'india',key:'lotus-pairs',title:['让两边一起开花','Twin lotus fountains'],origin:[1630,-5],approach:[-5,0],targets:[[2,0],[2,10],[10,0],[10,10]],
   help:['站到第一朵莲花上，按 G 或点分身留下分身，再到对岸踩亮另一朵。按住 X 或回收，去下一对重复。','Stand on the first flower and press G or Clone to leave a slime there. Cross to open its twin. Hold X or Recall, then repeat with the next pair.'],
   recovery:['花盘上要同时有本体和真实分身。落偏时回收，再站到花心投放。','Both your body and a live clone must occupy the pair together. Recall a misplaced clone and cast from the flower centre.']},
  {slug:'australia',key:'shell-chord',title:['跳一个和弦','Jump a chord'],origin:[1479,-62],approach:[0,-5],targets:[[0,2],[2.8,4],[0,6]],
   help:['按空格或跳跃，落到亮起的贝壳上。借弹力转向下一块，跳完两句旋律。','Use Space or Jump and land on the glowing shell. Steer the bounce to the next shell to play both phrases.'],
   recovery:['跳错会重亮本句的第一块贝壳。看颜色和起伏也能跟上。','A wrong note relights the first shell of this phrase. Follow the glow and pulse with sound off.']},
  {slug:'kenya',key:'balloon-pump',title:['给气球打气','Inflate the balloon'],origin:[1432,127],approach:[-5,0],targets:[[2,0],[5,0]],
   help:['跳上风箱中央，借它的回弹连续压三下。气球鼓满后，朝吊篮再跳进去。','Jump onto the centre of the bellows. Bounce on it three times, then steer your last jump into the basket.'],
   recovery:['落在草地上就跳回风箱。错过最后一跳，吊篮会在低处等你。','Jump back onto the bellows if you slip. The filled balloon waits low until you land in its basket.']},
];
export const courseRegion=(c:ClassicCourse|ScenicCourse)=>'world-slices/vol'+('volume' in c?c.volume:'01')+'/'+c.slug;
export const atlasCourses: (ClassicCourse|ScenicCourse)[]=[...classicCourses,...scenicCourses];
const byRegion=new Map(atlasCourses.map(c=>[courseRegion(c),c]));
export const courseFor=(id:string)=>byRegion.get(id);
