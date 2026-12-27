import {l} from './projects';
import type {JourneyState} from './state';
import {choose,mark} from './state';
export const trails=[
 ['school','史莱姆学院','Slime academy','sparkle'],['wind','乘风而行','On the wind','wave'],
 ['garden','第一片田','My first crop','sprout'],['home','我的家园','My home','home'],
 ['lake','柳岸渔趣','Willow fishing','fish'],['play','运动公园','Sports park','sport'],
 ['wild','动物朋友','Wild friends','paw'],['people','时光来客','Visitors in time','people'],
 ['ocean','航海与潜水','Sea and sky','boat'],['stars','星辰与远方','To the stars','star']
] as const;
export type Trail=typeof trails[number][0];
export const invites=[
 ['school','学习本领','Learn skills','sparkle'],['home','建造家园','Build a home','home'],
 ['garden','田园生活','Life on the farm','sprout'],['wild','结识朋友','Meet friends','paw'],
 ['play','运动娱乐','Play sports','sport'],['stars','探索世界','Explore the world','boat']
] as const;
type Step=[event:string,zh:string,en:string,marker?:string,highlight?:string];
export type Lesson={id:string;trail:Trail|'welcome';title:[string,string];steps:Step[];tip:[string,string];next:string[]};
const list:Lesson[]=[];
function add(trail:Lesson['trail'],id:string,zh:string,en:string,steps:Step[],tip:string,hint:string,...next:string[]){
  list.push({trail,id,title:[zh,en],steps,tip:[tip,hint],next});
}
export const lessons=list;
export const lesson=(id:string)=>list.find(q=>q.id===id);
export const caption=(q:Lesson)=>l(...q.title);
export const done=(j:JourneyState,id:string)=>j.marks.includes('learn/'+id);
export const complete=(j:JourneyState,q:Lesson)=>q.steps.every(([k])=>done(j,k));
export const active=(j:JourneyState)=>lesson(j.choices['learn/current']?.value??'');
export const later=(j:JourneyState,q:Lesson)=>!!j.choices['learn/later/'+q.id]?.value&&!complete(j,q);
export function cursor(j:JourneyState,q:Lesson){
  if(j.choices['learn/repeat']?.value===q.id){
    const page=Number(j.choices['learn/page']?.value);
    return Number.isInteger(page)&&page>=0&&page<=q.steps.length?page:0;
  }
  const i=q.steps.findIndex(([k])=>!done(j,k));
  return i===-1?q.steps.length:i;
}
export function track(j:JourneyState,id:string,repeat=false){
  const old=active(j),q=lesson(id);
  if(old&&old!==q&&!complete(j,old))choose(j,'learn/later/'+old.id,'1');
  if(q)choose(j,'learn/later/'+id,'');
  choose(j,'learn/current',q?id:'');
  choose(j,'learn/repeat',repeat&&q?id:'');
  choose(j,'learn/page','0');choose(j,'learn/fold','');
}
export function advance(j:JourneyState,event:string){
  const q=active(j),repeat=q&&j.choices['learn/repeat']?.value===q.id;
  const index=q?cursor(j,q):0;
  const first=mark(j,'learn/'+event);
  if(repeat&&q.steps[index]?.[0]===event)choose(j,'learn/page',String(index+1));
  return {first,progress:!!q&&cursor(j,q)>index,finished:!!q&&index<q.steps.length&&cursor(j,q)===q.steps.length};
}
export function suggest(j:JourneyState,q?:Lesson){
  const ready=(v:Lesson|undefined):v is Lesson=>!!v&&v.trail!=='welcome'&&v!==q&&!complete(j,v)&&!later(j,v);
  return [...new Set([...(q?.next??[]).map(lesson),...list.filter(v=>v.trail===q?.trail),...list].filter(ready))].slice(0,3);
}

add('welcome','arrival','初到凝露岛','First steps',[
 ['move','用 WASD 走几步。','Walk a few steps with WASD.','','move'],
 ['look','移动鼠标，看看四周。','Move the mouse to look around.'],
 ['jump','按空格跳起来。','Press Space to jump.','','jump'],
 ['switch','按 1–6 切换到另一种属性。','Press 1–6 to switch elements.','','switch'],
 ['spell','按 E 试放技能。','Press E to cast a skill.','','skill']
],'走动、转向、跳跃、换属性，再试一个技能。完成后可去读信、种田或建造。','Walk, look around, jump, switch elements and cast a skill. Then read the letter, farm or build.','welcome','sow','yard');
add('welcome','welcome','一封来自岛上的信','An island invitation',[
 ['move','用 WASD 或左摇杆走几步。','Walk a few steps with WASD or the stick.','','move'],
 ['look','移动鼠标或拖动画面，看看四周。','Move the mouse or drag to look around.'],
 ['shard','靠近金色碎片，自动拾取。','Walk up to the golden shard to collect it.','piece'],
 ['letter','到临水亭按 F 或点互动，取信。','Press F or tap at the pavilion to read the letter.','letter','interact']
],'跟着方向箭头靠近金色碎片。绕过花坛，沿石径去亭子读信。','Follow the arrow to a golden shard. Go around the flower bed and follow the stones to the pavilion.','basics','sow','beacon');
add('school','basics','迈出第一步','Finding your feet',[
 ['move','WASD 或左摇杆移动，鼠标或拖屏转向。','Walk with WASD or the stick. Drag to turn.','','move'],
 ['jump','轻按空格或跳跃，越过小障碍。','Tap Space or Jump to hop.','','jump'],
 ['dodge','右键或点闪避，向前突进。','Right-click or tap Dodge to dash.','','dodge']
],'在空地操作。按住 Shift 可以跑步，空中再按一次跳跃可二段跳。','Use open ground. Hold Shift to run. Jump again in midair for a double jump.','strike','lift');
add('school','strike','木桩的第一课','At the practice posts',[
 ['basic','到练习场，面向木桩轻点左键或普攻。','Face a post. Tap left mouse or Attack.','practice','attack'],
 ['switch','按 1–6 或点另一个头像切换属性。','Select another portrait or use 1–6.','practice','switch'],
 ['spell','按 E、R、Q 或点亮着的技能。','Cast a ready skill with E, R or Q.','practice','skill'],
 ['reaction','水系命中木桩后，换雷继续命中。','Hit one post with Water, then Lightning.','practice','attack']
],'靠近同一根木桩。3 或水头像普攻，再按 4 或雷头像连击。技能冷却时先试普攻。','Stand near one post. Attack with Water (3), switch to Lightning (4) and hit again. Use basic attacks during cooldowns.','air','lift','forms');
add('school','air','跃起追击','Take the fight aloft',[
 ['dodge','右键或闪避躲开攻击。','Right-click or Dodge to evade.','practice','dodge'],
 ['airhit','在木桩前起跳，空中连续普攻命中。','Jump in front of a post. Chain two attacks in the air.','practice','attack']
],'靠近再起跳。第三击时跳跃，空中追打，落地可重试。','Jump near the target on your third strike. Follow up in the air. Land and try again.','forms','defend');
add('school','colours','六色凝露','Six colours',[
 ['six','依次切换六种属性，在回忆里领取称号。','Try all six elements and equip your title in Memories.','','switch']
],'按 1 到 6 或依次点六个头像。切换成功才会记录。','Press 1–6 or tap each portrait. Only actual form changes count.','air','forms');
add('school','forms','更多的自己','More than one',[
 ['clone','按住 G 点击或用菜单分身。','Hold G and click or use Clone in the menu.','','attack'],
 ['recall','按住 X 或点召回，收回分身。','Hold X or Recall to bring clones back.'],
 ['spread','在陆地按住 C 或摊开。','Hold C or Spread on dry land.'],
 ['form','按住 Tab 或点幻形，选择一位伙伴。','Hold Tab or tap Forms and choose a hero.','','forms']
],'在陆地用史莱姆完成前三步。变成人形后可用相同入口切回史莱姆。','Use slime form on land for the first three steps. Use the same wheel to change back.','defend');
add('school','defend','守护凝露岛','Defend the island',[
 ['tame','追踪入侵，按 F 迎战，胜利后收服。','Track an invasion. Challenge it, defeat all foes and tame one.','wild-home'],
 ['summon','在万灵图鉴选已收服的战宠并召唤。','Summon a tamed companion from the bestiary.']
],'先在岸上迎战，避开预警。战斗结算后再靠近互动。生活伙伴和战宠分开。','Fight on land. Dodge warnings, then interact after victory. Battle companions are separate from pets.','gates');
add('wind','lift','第一次飞起来','Catch the breeze',[
 ['lift','选风（1），长按空格或跳跃升空。','Choose Wind (1). Hold Jump or Space to rise.','','jump'],
 ['glide','松开跳跃，向前滑翔。','Release Jump and glide forward.','','move'],
 ['steer','空中向左或右转，朝草地飞。','Steer left or right towards open grass.','','move'],
 ['land','轻点跳跃收伞，落到草地。','Tap Jump to fold the glider and land.','','jump']
],'先离开水面和屋檐。落地过早就重新长按跳跃升空，转动视角后向前滑。','Start clear of roofs and water. If you land early, rise again, turn the camera and glide forward.','chime','climb');
add('wind','climb','树屋之上','Above the trees',[
 ['ladder','面向树屋木梯，向前爬。','Walk into the treehouse ladder to climb.','forest-treehouse','move'],
 ['wall','跳离后，朝一面墙持续移动，贴墙攀爬。','Jump off and move into a wall to cling.','','move'],
 ['triple','连跳两次，再按跳跃撑伞。','Double jump and tap Jump a third time to glide.','','jump']
],'在梯上反向可下爬。空格跳离，T 松开。开伞前连续短按，不要一直按住。','Reverse to climb down. Space jumps off, T releases. Tap three times instead of holding.','chime');
add('wind','chime','风从哪里来','Where the wind starts',[
 ['chime','跟纸鸢到临水亭，互动开始追风。','Follow the kite and interact at the pavilion.','wind']
],'第一环起跳，第二环连跳两次再跳开伞。拾起铃片，回亭亲手挂铃。','Jump through the first ring. Tap Jump three times at the second. Collect the piece and hang it back at the pavilion.','gates','boat');

add('garden','sow','第一颗萝卜','My first radish',[
 ['plant','到西侧梯田，互动选萝卜或已有种子。','At the west terraces, interact and sow a seed. Try a radish.','bed','interact'],
 ['water','切水（3），在幼苗旁按 F 或点浇水。','Choose Water (3), then F or tap to water the sprout.','bed','interact'],
 ['harvest','等到成熟，在田边互动收获。','When ripe, interact at the bed to harvest.','bed','interact']
],'土干了要浇水，杂草用火清理。成熟但未授粉先切水收获。种子用完可去种子铺。','Water dry soil. Burn weeds with Fire. Switch to Water before harvesting. Refill seeds at the shop.','cook','orders','market');
add('garden','tend','让田地更丰饶','Help it grow',[
 ['warm','用火（2）互动，除草或温暖幼苗。','Use Fire (2) to weed or warm a sprout.','bed','interact'],
 ['pollen','用风（1）在田边互动授粉。','Use Wind (1) to pollinate a growing crop.','bed','interact'],
 ['orchard','到西侧苹果园，靠近成熟果树采果。','Pick ripe apples west of the terraces.','orchard','interact']
],'已照料的地块可改选下一棵幼苗。收获后原地可重新播种。','Try a fresh seedling if this one is tended. Replant after harvest.','cook','trees');
add('garden','cook','开饭啦','Supper is ready',[
 ['cook','到凝露小厨选有食材的菜，控火装盘。','Choose a recipe at the kitchen. Control heat and serve.','cook-stove','interact'],
 ['craft','手账打开工坊集市，用已有材料加工。','Open the journal workshop. Process an ingredient.','','book']
],'缺材料时先看配方，回田里收获或去柳岸钓鱼。','Check the recipe first. Harvest or fish at Willow Pier for missing ingredients.','orders','market','fish');
add('garden','orders','岛民的心愿','A neighbour’s wish',[
 ['accept','打开手账的岛民委托，挑选一单。','Choose a resident request in your journal.','request-board','book'],
 ['deliver','备齐物品，到公园门口的委托板交付。','Bring the items to the park request board.','request-board','interact']
],'选单时可查看材料来源。背包数量足够后，在木牌前确认交付。每日换单。','Check the source before accepting. Confirm at the board with all items. Requests change daily.','market','sow');
add('garden','market','请街坊试吃','A tasting for everyone',[
 ['market','收获后在我的凝露港选风物集市，亲手建设并试吃。','Build the Market in My port and host a tasting.','site-market','book']
],'带回一种收成或料理，追踪标牌。建设后再互动，选择展品并试吃。','Bring one crop or meal. Track the sign and build. Interact again to pick an exhibit and host a tasting.','party');
add('home','yard','我的第一座小院','My first courtyard',[
 ['expand','打开建造 → 扩地，点相邻的＋，核对报价后点「确认开垦并布置」。','Build → Expand. Choose an adjacent +, check the price and confirm the expansion.','','build'],
 ['place','在开阔处摆放一件物品。','Place a piece on open ground.','','build'],
 ['garden','选窗下菜园，在十米内摆齐田、花圃和茅屋。','Place a bed, flowers and a hut within 10 m.','','build']
],'打开建造灵感「窗下菜园」。红色预览时移开障碍，首块净地免费。已有地块可直接使用。','Pick Kitchen garden in Design ideas. Move red previews clear. The first empty plot is free. Existing land counts.','decor','trees','sow');
add('home','decor','小院设计师','Make it your own',[
 ['rotate','选择物件，用 Q、E 或旋转按钮转向。','Rotate a piece with Q, E or Rotate.','','build'],
 ['scale','选可缩放物件，用 R 或缩放按钮。','Resize a scalable piece with R or Scale.','','build'],
 ['move-prop','点选择编辑，拖动已摆好的物件到空地。','Choose Edit and drag a placed object onto open ground.','','build'],
 ['undo','点撤销，还原刚才的移动。','Use Undo to reverse your last move.','','build'],
 ['snapshot','摆好装饰，在快照页保存布局。','Place décor, then save a layout in Snapshots.','','build']
],'用选择编辑移动已放物件。误放可撤销。编辑结束点完成退出。','Move existing pieces with Edit. Undo mistakes and press Finish to leave.','trees');
add('home','trees','树荫下的新家','A house in the shade',[
 ['tree','到已购的扩建地块选择树种并种下。','Choose and plant a tree on an expansion plot.'],
 ['house','在建造中进入自由建房，确认第一座住宅。','Open house design in Build and confirm a custom house.','','build']
],'树冠要留在地块内。房屋受阻时转向、缩小或换空地。','Keep the canopy inside the plot. Rotate, resize or move blocked houses.','decor','sow');
add('lake','fish','柳岸第一条鱼','My first catch',[
 ['cast','在柳岸钓台互动，选落点后按 F 或点击水面抛竿。','Interact on Willow Pier. Pick a spot and cast with F or tap the water.','fish-harbor-pier','interact'],
 ['hook','等浮漂下沉，再按 F 或提竿。','Wait for the float to dip, then press F or Strike.','fish-harbor-pier'],
 ['fish','看浮漂提示按住或松手，外圈满就上鱼。竖条模式用绿条罩鱼。','Follow Hold and Release until the ring fills. In Vertical Bar, cover the fish.','fish-harbor-pier']
],'按住让浮漂旁的绿条上升，松开下落。轻松模式下张力到 70% 松手，35% 再按，反向压竿。逃脱后重新抛竿。','Hold to raise the green bar. Release to lower it. In relaxed mode release at 70%, reel at 35% and lean against the fish. Cast again if it escapes.','cook','boat','pond');
add('lake','pond','从鱼塘到远海','From pond to ocean',[
 ['pond','在家园鱼塘放入鱼苗。','Stock a pond in your garden.'],
 ['seafish','从柳岸启航，按 R 或船钓，收获海鱼。','Depart Willow Pier. Choose R or Fish and land a sea fish.','harbor-dock']
],'鱼塘需先建造。海钓时避开遭遇，离开渔点前收竿。','Build a pond first. Fish away from encounters. Stow your rod before leaving.','boat');

for(const [id,name,en,tip,hint] of [
 ['badminton','羽毛球','Badminton','对角发球，F 或击球回击，高球时跳跃扣杀。','Serve across the court. Tap F or Hit, then jump to smash high shots.'],
 ['tennis','网球','Tennis','对角发球，接发等一次落地，进圈时按 F 挥拍。','Serve diagonally. Let the serve bounce once, press F or Hit inside the ring.'],
 ['basketball','篮球','Basketball','轻点传球，长按 F 或投篮半秒再松开。抢断后先出三分线。','Tap to pass. Hold F or Shoot for half a second. Clear the arc after a steal.'],
 ['football','足球','Football','进攻右侧球门，轻点传球，长按 F 或射门蓄力。','Advance right. Tap to pass, hold F or Shoot near goal.'],
 ['swim','泳池竞速','Pool race','跳跃入水，按 F 或划水，见提示跳跃蹬壁，返回触壁。','Jump in, use F or Stroke, jump at the wall, touch the start wall on return.']
])add('play','match-'+id,name+'初体验',en+' debut',[
 ['sport-'+id,'到'+name+'场地互动，选队完赛。','Enter '+en+' at the sideline. Choose a team and finish.','sports-'+id,'interact']
],tip+' 完赛即可，输赢都算。',hint+' Finish, win or lose.','friends');
add('wild','watch','草丛里的邻居','Grassland neighbours',[
 ['observe','慢慢接近小动物，保持在视野中，等待图鉴登记。','Approach quietly. Keep an animal in view until it is logged.','creature'],
 ['befriend','寻找微光野兽，查看喜好并赠送食物。','Find a glowing animal. Check its favourite food and offer it.','beast','interact']
],'普通生态动物靠近自动登记。微光动物需备好喜爱的食物再按 F 或互动。目标离场时换一只。','Ordinary animals log automatically. Bring food to glowing ones and press F or Interact. Try another if it leaves.','habitat','friends','seek');
add('wild','habitat','留一片栖地','A place to stay',[
 ['habitat','在建造中布置栖地，吸引来客。','Build a habitat to attract visitors.','','build'],
 ['visitor','靠近栖地来客互动观察或投喂。','Approach a visiting animal and observe or feed it.','','interact']
],'查看建筑说明中的来访条件。等待时可以去认识其它动物。','Check habitat requirements in Build. Meet other animals while you wait.','seek');
add('wild','seek','伙伴的宝藏','Treasure hunt',[
 ['park','在我的凝露港建伙伴乐园，跟随伙伴找三处金光。','Build the Companion garden in My port. Find three golden glows.','site-park','book']
],'领养或观察动物能解锁乐园。靠近金光按 F 或点击寻找，没领宠物时海鸥会带路。','Adopt or log an animal. Press F or Search at each glow. A gull can guide you too.','party');
add('people','friends','问号下的朋友','Who is visiting?',[
 ['person','M 或小地图追踪问号，靠近交谈。','Track a ? on the map. Approach and talk.','person','interact'],
 ['invite','在相识的访客面板邀请同行。','Invite a known visitor to join you.','friend','interact'],
 ['together','和访客一起钓到鱼或完成一场比赛。','Catch a fish or finish a match with your visitor.','fish-harbor-pier']
],'当日行程会变。地图的勾是旧识，问号是陌生人，可在历史人物页查看记录。','Visitors move. Check marks are friends. Look for ? on the map, then review the history book.','duel','match-badminton');
add('people','duel','以武会友','A friendly duel',[
 ['duel','与访客交谈，选择切磋并完成对练。','Talk to a visitor and finish a friendly duel.','friend','interact']
],'优先选择提供切磋的访客。注意地面信号，失败后可重新邀请。','Find someone offering a duel. Dodge the marked ground. Invite them again to retry.','gates');
add('ocean','boat','从柳岸启航','Leave Willow Pier',[
 ['helm','在柳岸码头按 F、H 或点启航掌舵。','At Willow Pier, press F, H or Sail to take the helm.','harbor-dock','interact'],
 ['sail','长按 W 或向前，驶出十米。','Hold W or Forward and sail 10 m.'],
 ['turn','保持前进，按 A 或 D，或点左右箭头转弯。','While moving, hold A or D or steer with the side arrows.'],
 ['brake','向前航行时按住 S 或后退，感受船速降低。','While moving forward, hold S or Reverse to slow down.'],
 ['deck','按 F 或松舵，站到甲板上。','Press F or Release helm to stand on deck.'],
 ['boatdive','船边按 C 或点潜水，看看水下。','Dive beside the boat with C or Dive.'],
 ['board','上浮，靠近绳梯按 F 或登梯。','Surface. Press F or Board beside the ladder.'],
 ['dock','掌舵回到绿色泊位，按 H 或靠港结算。','Steer to a green berth. Press H or Dock to finish.','harbor-dock']
],'先离开浅滩，避开遭遇。空格或上浮回水面。找不到船就沿航向提示回柳岸重新启航。','Leave the shallows and avoid encounters. Space or Rise surfaces. Return to Willow Pier to sail again.','dive','nocturne','plane');
add('ocean','dive','水下的新世界','Beneath the waves',[
 ['swim','从海岸入水，游到外海深水区。','Swim offshore into deeper water.','harbor-dock'],
 ['dive','看到潜水按钮后，按 C 或点潜水。','When Dive appears, press C or tap it.'],
 ['marine','在水下靠近鱼群，保持入镜完成观察。','Keep a sea creature in view underwater to log it.'],
 ['surface','按空格或上浮，回到水面。','Use Space or Rise to surface.']
],'镜湖不是外海，可以从船边下潜。找不到鱼就沿礁石游动。','Use open sea or dive from a boat. Explore near reefs to find fish.','boat','nocturne');
add('ocean','plane','潮燕号试飞','First flight',[
 ['takeoff','从一号门旁的航图驾驶潮燕号，按空格或起飞。','Choose the plane at the sea chart near Gate 1. Tap Take off or Space.','outer-chart'],
 ['fly','巡航时选港口，按 L 或引导降落。','During cruise choose a port. Press L or Land.'],
 ['shore','停稳按 F、Enter 或点上岸。','Once moored, press F, Enter or Go ashore.']
],'A/D 转弯，W/S 升降，R/F 调油门。进近失败后拉起，重新引导。','Turn with A/D, climb with W/S and use R/F for throttle. Climb and retry if needed.','nocturne');
add('ocean','nocturne','花园港的邀请','A night at Garden Pier',[
 ['nocturne','到水晶宫岛找诺拉，调好喷泉再演奏。','Meet Nora at Crystal Palace, tune the fountain and play.','outer-chart'],
 ['music','回港建设海风音乐台，邀请街坊听夜曲。','Build the Sea stage back home and play for neighbours.','site-music','book']
],'跟随岛上任务去东喷泉再到管风琴。回港后在我的凝露港选音乐台。','Follow local invitations to the east fountain and organ. Track the stage in My port.','party');
add('stars','beacon','点亮归途','Light the way',[
 ['map','按 M 或点小地图，查看目的地。','Press M or tap the minimap.','','map'],
 ['anchor','追踪西阶梯田支锚，在旁边干地站稳。','Track West Terraces and stand on dry ground near its beacon.','home/farm'],
 ['warp','在地图点已亮锚，选「传送至此」。','Pick a lit anchor and choose Travel here.','','map']
],'主锚常亮。已亮过支锚可直接传送。等待落地，航行中传送会结束航程。','Main anchors stay lit. Travel to a lit one and wait for landing. Travel ends a voyage.','boat','space','world');
add('stars','world','五卷里的风景','Out into the world',[
 ['island','用外海航图或地图主锚，前往一座外岛。','Travel to an outer island by chart or main anchor.','outer-chart'],
 ['atlas','地图 → 世界地图册，选城市并抵达。','Map → World atlas. Pick a city and arrive.','','map'],
 ['goods','追踪菱形展台，拾取一件风物。','Track a diamond stand and collect a specialty.']
],'在地图册选择区域和地点。到当地后可追踪人物、故事和工坊，完成后从地图返回。','Choose a region and stop. Local markers lead to stories and workshops. Return via the map.','space','party');
add('stars','space','星芽号出发','Journey to the stars',[
 ['launch','追踪发射台，按 F 或登舱，确认升空。','Track the pad, board with F or Interact and launch.','star-pad','interact'],
 ['planet','在星图选择一颗星球，点降落。','Choose a planet on the chart and land.'],
 ['alien','M 追踪栖息地，按 F 或观察。','Track a habitat with M and press F or Observe.'],
 ['sample','追踪采集点，带一份样本回去。','Track a sample and collect it.'],
 ['return','菜单选择返回凝露岛。','Choose Return to the island from the menu.']
],'推荐向阳星。T 回到停靠点，F2 打开菜单。取消起飞后可以重新登舱。','Try Sun. T returns to the landing site. F2 opens the menu. Board again after cancellation.','sky','party');
add('stars','sky','把星空带回家','Bring the sky home',[
 ['sky','在我的凝露港建设观测台，放映星球。','Build the Starlight dome in My port and project a planet.','site-sky','book']
],'带回至少一种星球观察或样本，追踪观测台标牌，亲手建设后放映。','Record a species or take a sample. Track the dome sign, build it and start the show.','party');
add('stars','gates','穿过时光门','Step through time',[
 ['gate','到时光门选一项挑战，完成后回港。','Enter a time gate, finish a challenge and return.','time-gate-1','interact'],
 ['daily','完成一项今日精选日常，在手账查看进度。','Finish a daily activity and review your journal.','','book']
],'关内按 F1 查看当关步骤。「今日日常」可查看奖励条件。','Open F1 inside a chapter for its steps. Check reward conditions in Dailies.','museum');
add('stars','museum','海岬的收藏','Treasures of the cape',[
 ['bottle','去海岬灯塔，拾取一只漂流瓶。','Find a message bottle at Cape Lighthouse.','lighthouse','interact'],
 ['museum','进入时光博物苑，完成一次捐献。','Make a donation at the museum.','','book']
],'家园达到 5 级后可建海岬灯塔。漂流瓶每日补充。博物苑中查看缺少的展品，收集后再捐献。','Build Cape Lighthouse from home level 5. Bottles replenish daily. Check missing exhibits, collect one and donate.','party');
add('stars','party','全岛庆典','An island festival',[
 ['rehearse','初建三处设施后，到庆典广场彩排。','Build three facilities, then rehearse at the square.','site-fair','book'],
 ['fair','五处齐备，选节目和装饰，亲手开幕。','With five built, choose a programme and décor. Open the festival.','site-fair','book']
],'我的凝露港列出每处缺少的成果。还差哪一项，就从那里追踪新邀请。','See missing discoveries in My port. Pick an invitation there to fill each gap.');
