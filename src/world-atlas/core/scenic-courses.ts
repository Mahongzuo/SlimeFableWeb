import type { ClassicCourse, Words, XZ } from './classic';

export type Motion = 'take'|'deliver'|'turn'|'stamp'|'jump'|'push';
export interface Station { motion:Motion; at:XZ; label:Words }
export interface ScenicCourse extends ClassicCourse {
  volume:'02'|'04';
  stations:Station[];
  color:string;
}
const station=(motion:Motion,x:number,z:number,zh:string,en:string):Station=>({motion,at:[x,z],label:[zh,en]});
const take=(x:number,z:number,zh:string,en:string)=>station('take',x,z,zh,en);
const deliver=(x:number,z:number,zh:string,en:string)=>station('deliver',x,z,zh,en);
const turn=(x:number,z:number,zh:string,en:string)=>station('turn',x,z,zh,en);
const stamp=(x:number,z:number,zh:string,en:string)=>station('stamp',x,z,zh,en);
const jump=(x:number,z:number,zh:string,en:string)=>station('jump',x,z,zh,en);
const push=(x:number,z:number,zh:string,en:string)=>station('push',x,z,zh,en);
function course(volume:'02'|'04',slug:string,key:string,title:Words,origin:XZ,color:string,stations:Station[]):ScenicCourse{
  return {volume,slug,key,title,origin,color,stations,approach:[-5,0],targets:stations.map(s=>s.at),
    help:[stations.map(s=>s.label[0]).join(' → '),stations.map(s=>s.label[1]).join(' → ')],
    recovery:['看金圈找当前机关。落偏可以再跳，推偏从滑槽后重新靠近，转轮中断可以接着转。','Follow the gold ring to the current toy. Retry a missed landing, approach a slider from behind, or resume winding the wheel.']};
}
export const scenicCourses:ScenicCourse[]=[
  course('02','china','wall-lanterns',['长城传灯','Great Wall lantern relay'],[1016,24],'#e99b48',[
    take(3,0,'接过第一盏灯','Collect the first lantern'),deliver(22,4,'把灯送上东台','Carry it to the east stand'),
    stamp(12,-4,'摊开压动风箱','Flatten to pump the bellows'),take(4,3,'取回亮起的灯芯','Pick up the glowing wick'),
    deliver(26,-3,'点亮最后一座灯台','Light the final lantern tower')]),
  course('02','france','prism-tower',['巴黎折光塔','Paris prism tower'],[1792,-30],'#7fcbd5',[
    turn(4,0,'绕第一面镜架转动棱镜','Circle the first prism'),push(11,-3,'将透镜推到光路上','Slide the lens into the beam'),
    turn(23,4,'转动第二面棱镜','Turn the second prism'),jump(15,4,'跳落快门盘，让铁塔亮起来','Land on the shutter to light the tower')]),
  course('02','italy','gondola-yard',['威尼斯小船下水','Launch a gondola'],[1692,-9],'#5aaba8',[
    take(3,1,'取一把船桨','Collect the oar'),deliver(20,4,'把桨送到船架','Take the oar to the cradle'),
    turn(10,-4,'绕绞盘放松缆绳','Circle the winch to pay out the rope'),stamp(22,-4,'摊开压下止动楔','Flatten on the release wedge'),
    push(14,1,'推小船沿滑道下水','Push the gondola down its launch rail')]),
  course('02','peru','terrace-water',['梯田分水','Water the terraces'],[1500,-12],'#7dbd69',[
    push(4,0,'推开上渠的石闸','Push the upper sluice open'),stamp(17,4,'摊开封住漏水口','Seal the leak with your flat body'),
    push(9,-4,'把下渠石闸推到底','Slide the lower sluice fully open'),jump(25,1,'跳落水盘，让三层梯田灌满','Land on the basin to fill all three terraces')]),
  course('02','switzerland','alpine-bells',['山谷回声铃','Alpine echo bells'],[1143,17],'#cf9d52',[
    jump(4,0,'跳响低音铃','Land on the low bell'),jump(14,4,'到山腰应答中音','Answer on the middle bell'),
    turn(23,-3,'绕紧回声铃的发条','Wind the echo mechanism'),jump(13,-4,'再敲中音铃','Strike the middle note again'),jump(25,4,'跳响高音，奏出和声','Land on the high note for the chord')]),
  course('02','greece','oia-sails',['伊亚装风帆','Set the Oia windmill spinning'],[1351,126],'#65a9d5',[
    take(3,0,'拾起蓝帆布','Pick up the blue canvas'),deliver(22,3,'送到风车架','Carry it to the windmill frame'),
    stamp(12,-4,'摊开压平帆角','Press the sail corners flat'),turn(24,-3,'绕动轮轴，让风帆展开','Wind the axle to unfurl the sails')]),
  course('02','turkey','valley-balloon',['峡谷放飞彩球','Float a valley balloon'],[1710,-202],'#e69470',[
    take(4,1,'拾起气囊布','Gather the balloon fabric'),deliver(21,-3,'送到吊篮旁','Carry it to the basket'),stamp(11,4,'摊开压第一只风箱','Flatten on the first bellows'),
    stamp(22,4,'压满另一只风箱','Pump the second bellows'),turn(15,-4,'绕绳盘放缆，让彩球升起','Unwind the mooring to release the balloon')]),
  course('02','mexico','sun-disc',['拼出日轮','Assemble the sun disc'],[1749,-11],'#d4aa55',[
    push(3,0,'推金色圆片入槽','Slide the golden disc into its track'),take(13,4,'拾起缺失的光芒','Collect the missing sunray'),
    deliver(23,0,'补全日轮','Fit the ray to the sun disc'),turn(13,-4,'转动外圈对齐日纹','Align the outer ring'),jump(25,4,'跳落石盘展开日芒','Land on the stone to spread the rays')]),
  course('04','united-kingdom','riverside-clock',['河畔钟楼报时','Chime the riverside clock'],[1371,-95],'#dbaa57',[
    take(3,0,'取上弦钥匙','Pick up the winding key'),deliver(21,4,'把钥匙送入钟座','Fit the key to the clock'),
    turn(11,-4,'绕行上紧发条','Walk around to wind the clock'),jump(23,-2,'跳落低钟槌','Strike the low bell'),jump(14,4,'敲高音，钟楼报时','Strike the high bell for the hour')]),
  course('04','spain','mosaic-lizard',['拼花小蜥蜴','Mosaic lizard'],[1333,-44],'#54b7ac',[
    take(3,0,'拾起青瓷片','Pick up the turquoise tile'),deliver(22,3,'补上蜥蜴的背纹','Fill the stripe on its back'),
    take(8,-4,'取暖黄色瓷片','Pick up the amber tile'),deliver(25,-2,'补上尾巴的花纹','Complete its tail pattern'),stamp(15,4,'摊开压实整幅拼花','Flatten to set the mosaic')]),
  course('04','morocco','dye-yard',['染坊晾彩绸','Hang the dyed silks'],[1458,-70],'#d56b75',[
    take(3,0,'蘸取石榴红染料','Collect the red dye'),deliver(22,-3,'把染料带到布缸','Take the dye to the vat'),stamp(13,4,'摊开压匀绸面','Flatten to press the silk'),
    take(6,-4,'托起染好的绸卷','Lift the dyed roll'),deliver(25,4,'挂上绳架晾开彩绸','Hang the silk on the drying frame')]),
  course('04','norway','fjord-beacon',['峡湾点航灯','Light the fjord beacon'],[1330,-31],'#79c6d4',[
    take(3,0,'拾起灯镜','Pick up the lamp lens'),deliver(24,3,'把灯镜送到航标','Fit it to the beacon'),
    push(11,-4,'推反光板入轨','Slide the reflector into place'),turn(22,-3,'绕行转亮航灯','Turn the beacon until its beam sweeps the fjord')]),
  course('04','uae','wind-tower',['风塔送凉','Wake the wind tower'],[1623,-162],'#69c9c1',[
    turn(4,0,'绕迎风斗调方向','Turn the wind scoop'),push(12,3,'推开进风滑门','Slide open the air intake'),
    stamp(23,-2,'摊开封住旁路','Flatten to close the bypass'),turn(13,-4,'转动叶轮，吹起风带','Spin the impeller to lift the streamers')]),
  course('04','thailand','lotus-light',['莲灯出坞','Launch the lotus light'],[1123,-81],'#ed91ac',[
    take(3,0,'托起金色灯芯','Lift the golden wick'),deliver(19,-3,'送入莲台','Carry it to the lotus stand'),stamp(9,4,'摊开压出花瓣形状','Flatten to shape the petals'),
    push(23,3,'把花灯推入水槽','Slide the lotus light into the water trough')]),
  course('04','indonesia','bamboo-echo',['竹筒合鸣','Bamboo chorus'],[1575,200],'#a7bd68',[
    push(4,0,'推长竹筒入音架','Slide the long tube into its rack'),jump(14,-4,'跳响低音竹筒','Sound the low bamboo tube'),push(21,3,'推短竹筒入音架','Set the short tube on its rack'),
    jump(11,4,'应答中音','Answer with the middle note'),jump(25,-3,'奏响整排竹筒','Sound the full bamboo chorus')]),
  course('04','new-zealand','valley-wool',['山谷卷羊毛','Roll the valley fleece'],[1301,36],'#b49bc9',[
    push(3,0,'把松软毛团推上梳台','Roll the fleece onto the carding bench'),stamp(14,4,'摊开压平毛毡','Flatten to press the felt'),
    take(22,-3,'托起毛毡旗','Lift the felt pennant'),deliver(9,-4,'送到山谷旗杆','Carry it to the valley mast'),turn(24,3,'转绞盘升起羊毛旗','Wind the winch to hoist the pennant')]),
];
