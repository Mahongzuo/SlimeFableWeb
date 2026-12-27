// 虚构的手帐展台与演练，不添加史实。列序为门、展物、操作、结尾动词。
export type Model='book'|'arch'|'hall'|'rocket'|'station'|'stars'|'plane'|'radio'|'satellite'|'orbit'|'capsule'|'chip'|'dice'|'dam'|'horn'|'strings'|'lab'|'rover'|'dish'|'sub'|'ship'|'house'|'bridge'|'car'|'pond'|'bell'|'stage'|'ball'|'balloon';
type Entry=readonly [number,Model,string,string,string];
const pages: Record<string,Entry>={
  // 1101
  '1101-1923': [1,'book','CGBF','展开新书','Open the book'],
  '1101-1512': [2,'arch','BCTF','点亮穹顶','Light the dome'],
  '1101-defense': [3,'hall','','',''], '1101-match': [4,'rocket','','',''],
  '1101-skirmish': [5,'station','GBGXF','合拢舱段','Dock modules'],
  '1101-rpg': [6,'stars','JCBJF','连起星环','Link stars'],
  // 1102
  '1102-1949': [1,'plane','BSGF','放飞纸翼','Launch wings'],
  '1102-2000': [2,'station','GCTF','点亮舱灯','Switch on'],
  '1102-defense': [3,'plane','','',''], '1102-match': [4,'hall','','',''],
  '1102-skirmish': [5,'rocket','GCSGXF','快舟起飞','Lift off'],
  '1102-rpg': [6,'radio','BJSJF','播出画面','Go on air'],
  // 1103
  '1103-1977': [1,'hall','CBSTF','寄出春信','Send letter'],
  '1103-1957': [2,'stars','GTCF','留下星光','Leave a light'],
  '1103-defense': [3,'station','','',''], '1103-match': [4,'rocket','','',''],
  '1103-skirmish': [5,'satellite','GSGXF','展开影像','Reveal map'],
  '1103-rpg': [6,'hall','SJCJF','掠过金星','Fly past'],
  // 1104
  '1104-1977': [1,'orbit','GSBF','启动圆环','Spin ring'],
  '1104-1922': [2,'arch','BSCF','推开石门','Open doors'],
  '1104-defense': [3,'capsule','','',''], '1104-match': [4,'chip','','',''],
  '1104-skirmish': [5,'station','GTBGXF','接通三舱','Join modules'],
  '1104-rpg': [6,'arch','JBJTJF','点亮廊柱','Light pillars'],
  // 1105
  '1105-2007': [1,'satellite','SBTF','送回月影','Send moonlight'],
  '1105-2013': [2,'rocket','GBSF','向火星出发','To Mars'],
  '1105-defense': [3,'hall','','',''], '1105-match': [4,'satellite','','',''],
  '1105-skirmish': [5,'satellite','GCGXF','接通双星','Link pair'],
  '1105-rpg': [6,'dice','CGJJF','掷出双骰','Roll dice'],
  // 1106
  '1106-2002': [1,'dam','GCSF','合上水闸','Close gate'],
  '1106-1217': [2,'book','BGCF','印下蜡封','Seal charter'],
  '1106-defense': [3,'rocket','','',''], '1106-match': [4,'station','','',''],
  '1106-skirmish': [5,'rocket','GBGXF','展开星阵','Open array'],
  '1106-rpg': [6,'horn','JCSJF','吹响铜管','Play horn'],
  // 1107
  '1107-2003': [1,'strings','TCBF','拨响七弦','Play strings'],
  '1107-1867': [2,'lab','CGBF','点亮实验室','Light lab'],
  '1107-defense': [3,'station','','',''], '1107-match': [4,'radio','','',''],
  '1107-skirmish': [5,'rocket','GCSGXF','点火升空','Ignite'],
  '1107-rpg': [6,'rover','JCBJF','发出探针','Send probe'],
  // 1108
  '1108-1937': [1,'book','GTCF','点亮台灯','Light lamp'],
  '1108-1895': [2,'lab','SCBF','显出影像','Develop'],
  '1108-defense': [3,'dam','','',''], '1108-match': [4,'book','','',''],
  '1108-skirmish': [5,'dish','GSGXF','锁定脉冲','Lock pulse'],
  '1108-rpg': [6,'orbit','BJSJF','看彗尾划过','Trace comet'],
  // 1109
  '1109-2000': [1,'book','BCTF','展开年表','Unroll chart'],
  '1109-2005': [2,'satellite','BSGF','追向晨星','Fly to Venus'],
  '1109-defense': [3,'hall','','',''], '1109-match': [4,'satellite','','',''],
  '1109-skirmish': [5,'hall','GTBGXF','点亮湖畔','Light lakeside'],
  '1109-rpg': [6,'stars','SJCJF','点亮星图','Light sky'],
  // 1110
  '1110-1994': [1,'sub','SCGF','下潜','Dive'],
  '1110-1969': [2,'radio','GTBF','街角开播','Broadcast'],
  '1110-defense': [3,'sub','','',''], '1110-match': [4,'hall','','',''],
  '1110-skirmish': [5,'arch','GCGXF','展示月岩','Show sample'],
  '1110-rpg': [6,'ship','JBJTJF','靠岸','Dock'],
  // 1111
  '1111-1998': [1,'chip','GBTF','连通两端','Connect'],
  '1111-1572': [2,'stars','SGBF','标出新星','Mark star'],
  '1111-defense': [3,'plane','','',''], '1111-match': [4,'chip','','',''],
  '1111-skirmish': [5,'rocket','GBGXF','释放星群','Release stars'],
  '1111-rpg': [6,'station','CGJJF','出舱','Step out'],
  // 1112
  '1112-1866': [1,'house','BGCF','送出喜讯','Share news'],
  '1112-1936': [2,'bridge','BCSF','冲过彩带','Cross ribbon'],
  '1112-defense': [3,'station','','',''], '1112-match': [4,'ship','','',''],
  '1112-skirmish': [5,'plane','GCSGXF','编队飞过','Fly by'],
  '1112-rpg': [6,'chip','JCSJF','连成网络','Link network'],
  // 1113
  '1113-1125': [1,'house','CSBF','展开诗卷','Read poem'],
  '1113-1907': [2,'plane','CBTF','升起旋翼','Lift rotor'],
  '1113-defense': [3,'rocket','','',''], '1113-match': [4,'hall','','',''],
  '1113-skirmish': [5,'sub','GSGXF','放出声波','Send sound'],
  '1113-rpg': [6,'satellite','JCBJF','绕入轨道','Enter orbit'],
  // 1114
  '1114-1986': [1,'book','TGCF','递出股票','Hand over'],
  '1114-1969': [2,'rocket','BGSF','接通','AUX Set AUX'],
  '1114-defense': [3,'car','','',''], '1114-match': [4,'rover','','',''],
  '1114-skirmish': [5,'station','GTBGXF','完成对接','Dock'],
  '1114-rpg': [6,'pond','BJSJF','绽放睡莲','Bloom'],
  // 1115
  '1115-1931': [1,'radio','GCTF','发出电波','Transmit'],
  '1115-1971': [2,'chip','CGSF','启动芯片','Start chip'],
  '1115-defense': [3,'satellite','','',''], '1115-match': [4,'book','','',''],
  '1115-skirmish': [5,'bell','GCGXF','敲响开市钟','Ring bell'],
  '1115-rpg': [6,'hall','SJCJF','围坐圆桌','Join table'],
  // 1116
  '1116-2010': [1,'stage','TBGF','锣鼓开场','Open show'],
  '1116-1974': [2,'dish','GCBF','发出像素画','Send pixels'],
  '1116-defense': [3,'dish','','',''], '1116-match': [4,'satellite','','',''],
  '1116-skirmish': [5,'chip','GBGXF','亮起展台','Light stand'],
  '1116-rpg': [6,'ball','JBJTJF','扣球得分','Spike'],
  // 1117
  '1117-2014': [1,'bridge','BGSF','连起两岸','Link banks'],
  '1117-1970': [2,'rover','GSCF','驶过月面','Drive on'],
  '1117-defense': [3,'capsule','','',''], '1117-match': [4,'ship','','',''],
  '1117-skirmish': [5,'station','GCSGXF','接通廊桥','Join bridge'],
  '1117-rpg': [6,'ship','CGJJF','驶入运河','Enter canal'],
  // 1118
  '1118-1987': [1,'radio','SGTF','接通电话','Make call'],
  '1118-1928': [2,'ship','BTCF','拉响汽笛','Sound horn'],
  '1118-defense': [3,'capsule','','',''], '1118-match': [4,'satellite','','',''],
  '1118-skirmish': [5,'lab','GSGXF','点亮蓝图','Reveal plans'],
  '1118-rpg': [6,'satellite','JCSJF','展开天图','Reveal sky'],
  // 1119
  '1119-1982': [1,'hall','GBCF','收好展品','Store safely'],
  '1119-1969': [2,'ball','BSCF','射门','Shoot'],
  '1119-defense': [3,'satellite','','',''], '1119-match': [4,'house','','',''],
  '1119-skirmish': [5,'rocket','GTBGXF','打开整流罩','Open fairing'],
  '1119-rpg': [6,'capsule','JCBJF','稳稳着陆','Touch down'],
  // 1120
  '1120-1985': [1,'arch','CBGF','展开名录','Open register'],
  '1120-1998': [2,'station','TGSF','展开舱翼','Open wings'],
  '1120-defense': [3,'rocket','','',''], '1120-match': [4,'ship','','',''],
  '1120-skirmish': [5,'dish','GCGXF','展开镜头','Open lens'],
  '1120-rpg': [6,'book','BJSJF','展开公约','Open book'],
  // 1121
  '1121-1984': [1,'lab','SGCF','推开园门','Open park'],
  '1121-1783': [2,'balloon','BGTF','升空','Ascend'],
  '1121-defense': [3,'capsule','','',''], '1121-match': [4,'dish','','',''],
  '1121-skirmish': [5,'rocket','GBGXF','传回影像','Send film'],
  '1121-rpg': [6,'horn','SJCJF','播放童谣','Play tune'],
  // 1122
  '1122-1977': [1,'book','CGTF','送出准考证','Send ticket'],
  '1122-1869': [2,'ship','GSBF','扬帆','Set sail'],
  '1122-defense': [3,'book','','',''], '1122-match': [4,'car','','',''],
  '1122-skirmish': [5,'pond','GCSGXF','铺满草格','Plant grid'],
  '1122-rpg': [6,'dice','JBJTJF','播放影片','Run film'],
  // 1123
  '1123-1527': [1,'ship','SBGF','收起书卷','Roll scroll'],
  '1123-1963': [2,'radio','CGBF','开播','On air'],
  '1123-defense': [3,'plane','','',''], '1123-match': [4,'radio','','',''],
  '1123-skirmish': [5,'satellite','GSGXF','连通双星','Link stars'],
  '1123-rpg': [6,'satellite','CGJJF','联网','Connect'],
  // 1124
  '1124-1934': [1,'house','CGBF','挂好木牌','Hang sign'],
  '1124-1859': [2,'book','GBCF','翻开新页','Turn page'],
  '1124-defense': [3,'satellite','','',''], '1124-match': [4,'radio','','',''],
  '1124-skirmish': [5,'satellite','GTBGXF','雷达开机','Start radar'],
  '1124-rpg': [6,'arch','JCSJF','展出化石','Exhibit fossil'],
  // 1125
  '1125-2005': [1,'strings','BTCF','奏响乐曲','Play music'],
  '1125-1915': [2,'orbit','GBSF','弯曲星光','Bend light'],
  '1125-defense': [3,'rocket','','',''], '1125-match': [4,'satellite','','',''],
  '1125-skirmish': [5,'rocket','GCGXF','合练点火','Rehearse'],
  '1125-rpg': [6,'arch','JCBJF','贯通隧道','Open tunnel'],
  // 1126
  '1126-1905': [1,'book','GCTF','印出新刊','Print issue'],
  '1126-2011': [2,'rover','SCBF','送出火星车','Launch rover'],
  '1126-defense': [3,'capsule','','',''], '1126-match': [4,'rover','','',''],
  '1126-skirmish': [5,'bell','GBGXF','敲响铜锣','Sound gong'],
  '1126-rpg': [6,'satellite','BJSJF','放飞卫星','Launch'],
  // 1127
  '1127-2011': [1,'stage','GTSF','提线谢幕','Take bow'],
  '1127-1895': [2,'book','GCCF','封好手稿','Seal pages'],
  '1127-defense': [3,'hall','','',''], '1127-match': [4,'ship','','',''],
  '1127-skirmish': [5,'satellite','GCSGXF','接通信号','Send signal'],
  '1127-rpg': [6,'lab','SJCJF','标出刻度','Mark scale'],
  // 1128
  '1128-2018': [1,'pond','GSCF','打开泉闸','Open sluice'],
  '1128-1964': [2,'satellite','CBTF','锁定导航星','Lock star'],
  '1128-defense': [3,'ship','','',''], '1128-match': [4,'satellite','','',''],
  '1128-skirmish': [5,'satellite','GSGXF','近月制动','Brake'],
  '1128-rpg': [6,'ship','JBJTJF','驶出海峡','Sail out'],
  // 1129
  '1129-2022': [1,'pond','CSCBF','收青','Gather tea'],
  '1129-1972': [2,'radio','BSBF','发出弹球','Serve ball'],
  '1129-defense': [3,'rocket','','',''], '1129-match': [4,'capsule','','',''],
  '1129-skirmish': [5,'satellite','GTBGXF','标出月轨','Trace orbit'],
  '1129-rpg': [6,'plane','CGJJF','越过极点','Fly over'],
  // 1130
  '1130-1992': [1,'arch','GBSF','打开天窗','Open window'],
  '1130-1872': [2,'ball','SBGF','传球','Pass'],
  '1130-defense': [3,'station','','',''], '1130-match': [4,'rocket','','',''],
  '1130-skirmish': [5,'stars','GCGXF','转动圭表','Turn dial'],
  '1130-rpg': [6,'ship','JCSJF','转动明轮','Turn wheel'],
};
export const gestures={
 B:['弹跳摘光','Jump for light','Space'],C:['摊开压印','Press flat','KeyC'],G:['投分身','Cast clone','KeyG'],
 S:['滑过光带','Glide','ShiftLeft'],T:['合拍','Chime','KeyF'],X:['收回分身','Recall','KeyX'],
 J:['击破泡盾','Strike','KeyJ'],F:['落款','Finish','KeyF']
} as const;
// The highlighted piece changes with the exhibit. These are instructions for the model.
export const parts:Record<Model,readonly [string,string]>={
 book:['书页','Pages'],arch:['拱门','Arch'],house:['屋檐','Eaves'],hall:['门廊','Porch'],
 rocket:['箭体','Rocket'],station:['对接环','Docking ring'],stars:['星环','Star ring'],plane:['机翼','Wings'],
 radio:['天线','Antenna'],satellite:['太阳翼','Solar wings'],orbit:['轨道环','Orbit'],capsule:['舱门','Hatch'],
 chip:['引脚','Pins'],dice:['点阵','Dots'],dam:['闸门','Sluice'],horn:['喇叭口','Horn'],
 strings:['琴弦','Strings'],lab:['玻璃瓶','Flask'],rover:['车轮','Wheels'],dish:['天线盘','Dish'],
 sub:['舷窗','Porthole'],ship:['船舷','Hull'],bridge:['桥索','Cables'],car:['车灯','Lights'],
 pond:['花瓣','Petals'],bell:['钟摆','Clapper'],stage:['幕布','Curtain'],ball:['球面','Ball'],balloon:['吊篮','Basket']
};
export type Gesture=keyof typeof gestures;
export function novemberPage(id:string){
 const row=pages[id];if(!row)return;
 const [gate,model,pattern,zh,en]=row;
 return {gate,model,actions:pattern.split('') as Gesture[],zh,en,day:Number(id.slice(2,4))};
}
export type Page=NonNullable<ReturnType<typeof novemberPage>>;
export function novemberInfo(id:string){
 const page=novemberPage(id);if(!page?.actions.length)return {};
 const steps=page.actions.slice(0,-1).map(a=>gestures[a][0]);
 return {mechanic:'银杏手帐 · '+page.zh,playerGoal:[...steps,page.zh].join(' → '),requiredAbilities:['移动',...new Set(steps)],optionalAbilities:['收集三枚银杏叶'],abilityReview:'机关校验'};
}
