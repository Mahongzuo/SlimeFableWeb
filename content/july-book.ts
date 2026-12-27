// 展品、试炼、灯位与走法为虚构，历史文字取自原登记。
import {atlasRecords} from './atlas-records';
import {abilityRecords} from './ability-records';
import {julySkirmishSpecs} from '../src/templates/july-skirmish';

// Columns follow the six gates. Last two columns choreograph the first and last gates.
const calendar=[
 'station car flower bridge station tape jct bhs',
 'moon car peaks peaks gear blimp cjt sjb',
 'car sun satellite dish rocket car djc dhs',
 'star desk satellite palace satellite flower jct bsj',
 'car sun satellite bird gate desk cjd hsb',
 'paint car palace gear plane vial cjt jbs',
 'paint telescope sub palace palace bread jtc shb',
 'car sun keys peaks desk ship jdc djb',
 'sun moon satellite satellite satellite tennis ctj bhd',
 'sun sun rocket sub desk satellite tjc jhs',
 'press car ship ship tower earth cjt sbh',
 'car moon rocket station flame dish dcj hbs',
 'field paint flame truck panda guitar jcd bhs',
 'sun car palace station station orbit ctj sjh',
 'car sun palace car station stone jdc bhj',
 'rocket car rocket paint sub compass cjt dhb',
 'car desk peaks orbit station satellite djc jsb',
 'sun car rocket palace satellite bridge jtc hsb',
 'flame car station satellite plane station jcd sdb',
 'lander sun station satellite rocket lander cjt jbh',
 'type moon ship flame windmill lander jct bhs',
 'paint keys sun bells desk car ctj djs',
 'moon moon rocket ship satellite cone tjc shb',
 'car sun rocket sub sub peaks djc bjs',
 'flame paint ship rocket rocket plane cjd dhs',
 'car moon sub satellite ship desk jdc jhb',
 'moon sun palace rocket target ship ctj shb',
 'dome car flame palace target flower jct hbj',
 'moon car target satellite pool rocket tjc jhs',
 'car sun satellite gear court truck cdj dhb',
 'moon moon satellite flame pool rover jtc bjs'
].map(line=>line.split(' '));
export const julyModel=(day:string,gate:number)=>calendar[Number(day.slice(2))-1][gate-1];
export const settingFor=(model:string)=>/^(moon|sun|star|satellite|rocket|orbit|earth|lander|rover|dish|telescope)$/.test(model)?'stars':
 /^(station|car|truck|gear|palace|tower|gate|bridge)$/.test(model)?'town':
 /^(sub|ship|blimp|bird|pool|windmill)$/.test(model)?'river':
 /^(press|desk|vial|bread|paint|type|tape|keys|stone|guitar|bells|compass)$/.test(model)?'study':
 /^(peaks|dome|plane)$/.test(model)?'ridge':'grove';
export const moves={
 j:['弹跳','Jump','Space','按空格弹起，跳过亮环。','Jump through the hoop with Space.'],
 c:['压印','Press','KeyC','按一次 C 摊开，等印章压满。','Press C once and stay flat until full.'],
 t:['定格','Capture','KeyF','白针进入绿段按 F 定格。','Press F when the needle is in green.'],
 d:['滑行','Glide','ShiftLeft','按 Shift 贴地滑过光带。','Press Shift to glide along the ribbon.'],
 g:['投分身','Cast','KeyG','按 G 投向前面的铜盘，自动瞄准。','Press G to cast at the copper pad ahead. Aim is automatic.'],
 x:['回收','Recall','KeyX','按 X 收回分身，让灯光汇合。','Press X to recall the clones and join the lights.'],
 b:['反击','Counter','KeyJ','白针进绿段按 J，反弹光球。','Press J in green to reflect the orb.'],
 h:['防守','Guard','KeyC','按一次 C 摊开，让光波从头顶通过。','Press C once to flatten under the wave.'],
 s:['弹射','Launch','Space','空格跳起，把光球顶回去。','Press Space to bounce the orb back.'],
 e:['通电','Power','KeyF','按 F 给线圈通电。','Press F to power the coil.'],
 w:['登台','Ascend','Space','在台阶前按空格跃上高台。','Press Space by the steps to leap onto the platform.'],
 f:['收尾','Finish','KeyF','在最后的双灯之间按 F 收尾。','Press F between the last two lanterns to finish.']
} as const;
export type Move=keyof typeof moves;
const finales:Record<string,[string,string]>={
 station:['鸣笛发车','Sound the whistle'],car:['亮起计时牌','Light the timing board'],sun:['留住日影','Capture the shadow'],moon:['合上月影册','File the lunar plate'],
 star:['点亮客星','Light the star'],paint:['展出画作','Unveil the painting'],press:['印出封面','Print the cover'],type:['印出末行','Type the last line'],
 field:['开球','Kick off'],rocket:['点火升空','Lift off'],lander:['放下着陆架','Lower the landing gear'],flame:['点燃圣火','Light the flame'],
 dome:['开启观测站','Open the station'],desk:['翻开书页','Turn the page'],keys:['奏响和弦','Play the chord'],telescope:['打开镜盖','Open the lens']
};
const patterns={duet:'ggcx',relay:'gjex',circuit:'ecj',combo:'jbb',climb:'wec',tide:'cdj'};
// The chapter still teaches a single input at a time. Its purpose changes with the exhibit.
const jobs:Record<string,[string,string]>={
 station:['越过道岔/压下扳手/对准进站灯','Clear the switch/Set the lever/Line up the signal'],
 car:['驶出维修区/通过弯道/冲向终点','Leave the pits/Take the bend/Approach the line'],
 moon:['调整镜座/追踪月影/记录食相','Set the mount/Follow the shadow/Record the phase'],
 sun:['打开观测窗/追踪日影/校准光环','Open the shutter/Trace the shadow/Align the corona'],
 star:['升起星盘/固定底座/对准星光','Raise the chart/Secure the mount/Find the star'],
 paint:['铺平画纸/拾取颜料/落下最后一笔','Smooth the paper/Pick up pigment/Place the last stroke'],
 press:['压平纸页/校准套色/提起印框','Press the page/Register the ink/Lift the frame'],
 type:['提起字锤/压下字键/对准行尾','Lift the typebar/Press the key/Find the margin'],
 field:['接住传球/稳住球心/带球向前','Receive the pass/Control the ball/Dribble upfield'],
 rocket:['压紧接口/打开支架/对准发射窗','Seal the joint/Open the cradle/Time the launch'],
 lander:['展开支架/调整高度/对准落点','Extend the struts/Adjust height/Align the landing'],
 flame:['接过火种/稳定火苗/送往火盆','Take the torch/Steady the flame/Reach the brazier'],
 dome:['展开天线/固定镜座/对准刻度','Open the antenna/Fix the mount/Align the dial']
};
const tasks:Record<string,[string,string]>={
 duet:['点亮第一印/点亮第二印/压合双印/收回两束光','Light the first seal/Light the second seal/Join the seals/Recall both lights'],
 relay:['把光送到彼岸/越过接力环/接通远端灯/收回光束','Cast across the gap/Clear the relay ring/Power the far lamp/Recall the light'],
 circuit:['点亮线圈/接通触点/弹起闭环','Light the coil/Bridge the contacts/Close the loop'],
 combo:['敲响第一声/接住回声/合上最后一拍','Strike the first note/Catch the echo/Resolve the beat'],
 climb:['跃上高台/点亮台灯/压下观测印','Leap onto the stand/Light the lamp/Stamp the observation'],
 tide:['贴近水线/滑过浮标/跃起取样','Reach the waterline/Glide past the buoy/Leap for the sample']
};
const first=new Set(atlasRecords.filter(a=>a[0].startsWith('07')).map(a=>a[0]+'-'+a[1]));
const second=new Map(abilityRecords.filter(a=>a[0].startsWith('07')).map(a=>[a[0]+'-'+a[1],a[6]]));
export function julyPage(id:string,guard=false){
 if(!id.startsWith('07'))return;
 const day=id.slice(0,4),row=calendar[+day.slice(2)-1],mode=second.get(id);
 const gate=first.has(id)?1:mode?2:id===day+'-skirmish'?5:id===day+'-rpg'?6:0;
 if(!gate||!row)return;
 const model=row[gate-1];
 const pattern=gate===1?row[6]:mode?patterns[mode]:gate===5?['gjgx','gcgx','gdgx'][+day%3]:guard?'chbs':row[7]+'b';
 const actions=Array.from(pattern+'f') as Move[];
 const steps=actions.map((a,i):[string,string]=>{
   const [zh,en]=moves[a];
   if(gate===5){
     const target=julySkirmishSpecs[day].names[i];
     return a==='f'?['放行信号','Release the signal']:[target+' · '+zh,'Beacon '+(i+1)+' · '+en];
   }
   if(gate===6)return a==='f'?['启动展品','Activate the exhibit']:['第 '+(i+1)+' 回合 · '+zh,'Round '+(i+1)+' · '+en];
   if(a==='f')return finales[model];
   const [cn,english]=mode?tasks[mode]:jobs[model];
   return [cn.split('/')[i]+' · '+zh,english.split('/')[i]+' · '+en];
 });
 return {day,gate,model,actions,steps};
}
export function julyInfo(id:string){
 const p=julyPage(id);if(!p)return {};
 return {mechanic:p.model,playerGoal:p.steps.map(s=>s[0]).join(' → '),
 requiredAbilities:[...new Set(p.actions.slice(0,-1).map(a=>moves[a][0]))],optionalAbilities:['跳跃摘星'],abilityReview:'机关校验'};
}
