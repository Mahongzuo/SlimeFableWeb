import {L,type Copy} from '../../i18n/locale';

// The entire gate plaza and the starting approach stay clear, even while detouring.
export function allowedStreet(x:number,z:number){return x<=-31||z>=34}
export type Point=[number,number];
export type Neighbor={
  id:string; name:Copy; action:Copy; line:Copy; again:Copy;
  home:Point; away:Point; height:number; build:number; coat:number; trim:number;
  style:number; group:number;
};
function person(id:string,zh:string,en:string,act:string,verb:string,line:string,english:string,
  memory:string,recall:string,home:Point,away:Point,height:number,build:number,coat:number,trim:number,style:number,group=-1):Neighbor{
  return {id,name:L(zh,en),action:L(act,verb),line:L(line,english),again:L(memory,recall),home,away,height,build,coat,trim,style,group};
}
// Pairs in each neighbourhood have a shared work break. Positions are metres on the existing paths.
export const locals=[
  person('rope','阿渡','Du','一起盘绳','Coil rope','顺着绳子的劲儿往里绕。','Follow the twist as you coil it.','你上次盘的绳，今早一抖就开了。','Your last coil came free with a single flick.',[4.53,94.16],[4.1,92.72],1.82,1.1,0x275776,0xe99857,0),
  person('lamp','小满','Man','试灯','Test a lantern','帮我看看，这盏灯顺风会晃吗？','Does this lantern rock in the wind?','那盏灯，阿渡在船上都瞧见了。','Du saw our lantern from his boat.',[5.92,94.2],[5.51,92.96],1.53,.96,0xb54a38,0xffce71,1),
  person('post','青禾','Qinghe','问去公园的路','Ask for directions','往那边走，看到红篷就是公园。','Follow my hand to the red awning in the park.','找到风车了吗？这次我把近路也画上。','Found the mill? I added a shortcut this time.',[14.8,35.81],[14.34,34.82],1.64,.92,0x287663,0xf4c46b,2),
  person('umbrella','方叔','Fang','撑一把伞','Open the parasol','站过来，这里刚好能遮两个人。','Come closer. It fits two.','上回那根松动的伞骨，已经换好了。','I replaced the loose rib we found.',[16.2,35.89],[15.8,34.95],1.76,1.06,0x605878,0xde9069,3),
  person('map','小岚','Lan','辨认地标','Find landmarks','月门里是小院，风车后面是镜湖。','The moon gate leads home. The lake is beyond the windmill.','沿上次那条路走，这回看一眼湖边的画架。','Take our old route and look for the easel.',[-33.35,54.26],[-34.52,55.71],1.56,.98,0x477aa1,0xe5d593,4),
  person('tea','云娘','Yun','分一盏茶','Share tea','小口喝，杯沿还烫。','Sip slowly. The rim is hot.','还是上次那只杯子，给你温好了。','I warmed your usual cup.',[-34.83,54.27],[-35.98,55.8],1.72,1.02,0x913f54,0xf3c38d,5),
  person('kite','阿筝','Zheng','试风','Check the wind','等风把尾巴吹直，再跑。','Wait for the tail to straighten, then run.','线轴已经松了一格，试试上次的风向吧。','I loosened the reel a notch. Try the same wind.',[-2.96,47.47],[-2.88,48.12],1.8,.89,0x268781,0xffbd54,6),
  person('candy','棠婶','Tang','转一串糖','Spin a skewer','转个圈，糖壳才裹得匀。','One slow turn for an even glaze.','给你留了上回喜欢的薄糖衣。','I saved a thin shell for you again.',[10.05,39.7],[10.02,40.5],1.58,1.19,0xa53842,0xf8c079,7),
  person('drum','冬冬','Dong','跟着鼓点合拍','Join the beat','听我敲两下，下一拍就跟上！','Two beats from me, then join in!','上次那段还记得吗？再来一遍。','Remember our duet? Once more!',[1.35,56.5],[1.02,57.82],1.39,1.03,0x345588,0xffab43,8),
  person('flower','绣球','Xiu','挑花色','Choose a bloom','看这朵，迎光会变颜色。','Hold it to the light to see the colour change.','照你选的花色，又配了一束。','Another bouquet in your colour.',[2.83,56.5],[3.04,57.75],1.59,.9,0x99669b,0xffd3b0,9),
  person('wind','阿梢','Shao','辨风向','Read the breeze','看叶片，风正往公园里去。','Watch the vanes tilt toward the park.','你上回说得准，风车又转了。','You called it. The mill is turning again.',[16.1,51],[15.1,52],1.87,1.04,0x346060,0xf8d188,10),
  person('ribbon','圆仔','Yuan','理彩带','Untangle ribbons','捏住这头，我来捋顺。','Hold this end while I smooth it out.','你理的彩带已经挂上啦。','I hung up the ribbons we fixed.',[-4.34,47.1],[-4.75,45.8],1.29,1.04,0xdb733d,0xffde78,11),
  person('fish','芦生','Lu','一起看漂','Watch the float','等漂尖没下去，再提竿。','Lift when the tip dips under.','上回那条鱼，又游回来了。','Our old fish is back.',[-2.92,93.84],[-4.14,94.1],1.74,.99,0x355a68,0xcbb580,12),
  person('paint','白汀','Bai','站进画里','Sit for a portrait','别动，让我记下你身上的湖光。','Hold still while I paint the light on you.','翻到你上次那页，给它添一笔。','Let me add a brushstroke to your last portrait.',[-1,94.5],[.45,93.1],1.71,.9,0x456b90,0xf3d595,13),
  person('bird','听雨','Tingyu','听鸟鸣','Listen for birds','嘘，听芦苇那边。','Shh. Listen by the reeds.','听见没？还是上次那一对。','Hear them? Our pair came back.',[24.8,109],[25.6,106],1.63,1.01,0x667941,0xffbc6f,14),
  person('boat','莲姨','Lian','折荷叶船','Fold a leaf boat','把两角拢起来，就能漂啦。','Bring the corners together so it floats.','上回的小船漂到荷花底下了。','Our little boat reached the lilies.',[25.5,110.3],[26,112],1.54,1.09,0x885076,0xe8b78e,15),
  person('fruit','谷穗','Sui','送一篮果','Pass the fruit','扶稳这篮果子，阿秤来接。','Steady the basket. Cheng will catch it.','棠婶收到了，上次那篮果子正好做糖串。','Tang made skewers with our last delivery.',[-36,6],[-36.9,6],1.6,.96,0xcd7141,0xffdc8e,16),
  person('scale','阿秤','Cheng','试一试秤','Try the scales','看秤杆，平了就刚好。','When the beam is level, we have it.','你上次称的分量，一颗也没差。','Your last basket was spot on.',[-34.5,6],[-33.5,6],1.8,1.08,0x426687,0xc8ce80,17),
  person('leaf','春芽','Ya','闻新茶','Smell the tea','揉开这片叶子，闻闻。','Crush this leaf and smell it.','上回那批茶已经焙好了。','That tea we picked is roasted now.',[-46,-2],[-47.5,-3],1.52,.97,0x58925a,0xffca77,18),
  person('flour','石叔','Shi','筛细面','Sift flour','左右轻晃，别撒到鞋上。','Side to side. Mind your shoes.','用你筛的面，蒸出了好软的馒头。','Your flour made lovely soft buns.',[-44.6,-2],[-43.3,-3],1.7,1.22,0x785445,0xeeb879,19),
  person('wheel','榛伯','Zhen','听水轮','Listen to the wheel','清掉枯枝，听听轴心响不响。','Clear the twigs and listen to the axle.','你听，修过的那颗轴帽稳多了。','Listen. That cap we fixed sits tight.',[-89.29,102.35],[-89.33,101.82],1.57,1.17,0x3c645e,0xd59758,20),
  person('nut','栗子','Li','认松果','Inspect pine cones','挑开口的，里面才有好松子。','Look for open cones with good seeds.','你教我挑的松子，榨油可香了。','Your pine nuts made fragrant oil.',[-90.71,102.23],[-91.42,101.86],1.35,1.03,0xb95738,0xffdb87,21),
  person('glow','松青','Song','看萤火','Watch fireflies','遮住灯光，等一等。','Shade the lamp and wait.','那些小光点还认得你。','The little lights remember you.',[-58,66],[-59.3,67.5],1.9,.95,0x385346,0xe4b055,22),
  person('bamboo','竹安','An','编竹骨','Weave bamboo','交叉压住两片竹篾。','Cross the strips and press.','阿筝试过你编的骨架了，轻得很。','Zheng tried your frame. Light as air!',[-56.6,66],[-55,66],1.66,1.12,0x766084,0xe9bd77,23)
];
const parties=[
  ['写生搭档','Sketchers','让出画位','Share the view','站我旁边，刚好入画。','Join me in the frame.',13,4.8,45],
  ['背包旅伴','Hikers','一起看地图','Compare maps','这条路能走到风车。','This path leads to the mill.',4,5.3,68.2],
  ['亲子游','Family','挥手打招呼','Wave hello','看，那只蝴蝶要飞了！','Look at that butterfly!',11,.8,44],
  ['观鸟客','Birders','借望远镜','Borrow binoculars','沿着水面找一找。','Scan the waterline.',14,11.5,90.7],
  ['赶集商旅','Traders','看货样','See the goods','这批茶才到港。','Fresh tea, just landed.',18,-37.1,1.3],
  ['巡游乐手','Buskers','拍手伴奏','Clap along','和我们一起拍手吧。','Clap along with us.',8,6,51]
] as const;
export const guests=parties.flatMap(([zh,en,a,v,line,t,style,x,z],group)=>[0,1].map(i=>
  person('guest-'+group+'-'+i,zh+(i?'·乙':'·甲'),en+(i?' B':' A'),a,v,line,t,line,t,[x+i*1.4,z],[x+i*1.4+1,z+2.4],
    group===2&&i?1.24:1.55+((group*7+i*5)%11)*.028,i?.94:1.05,[0x546aa4,0xaf693c,0x458971,0x816983,0xb44e39,0x406687][(group+i)%6],
    i?0xf0b465:0xe3d3b1,i?(style+5)%24:style,group)));
export const roster=[...locals,...guests];
export function visiting(date:string,hour:number){
  const slot=(Math.floor(Date.parse(date)/86400000)+Math.floor(hour/6))%6;
  return [slot,(slot+2)%6,...(hour>=6&&hour<19?[(slot+4)%6]:[])];
}
