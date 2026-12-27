// 虚构的盛夏机关和路线。史实、出处及收藏继续取自原章节和固定模式。
import {atlasRecords} from './atlas-records';
import {abilityRecords} from './ability-records';
import {augustPilots} from './august-pilots';
import {L,type Copy} from '../src/i18n/locale';

export type Model='flask'|'moon'|'sun'|'car'|'press'|'rocket'|'train'|'camera'|'radio'|'podium'|'plane'|'bridge'|'turbine'|'stage'|'ship'|'book'|'bell'|'tree'|'coil'|'satellite'|'screen'|'arch'|'ball'|'flower'|'film'|'pen'|'wheel'|'scope';
// Each line is one date, in physical gate order.
export const exhibits:readonly (readonly Model[])[]=[
 ['flask','car','train','camera','screen','podium'],
 ['moon','car','bridge','screen','ball','coil'],
 ['moon','car','turbine','press','stage','arch'],
 ['car','rocket','plane','podium','plane','stage'],
 ['sun','pen','plane','press','tree','ball'],
 ['car','sun','turbine','screen','satellite','car'],
 ['ball','sun','bridge','film','wheel','ship'],
 ['car','moon','podium','book','ship','pen'],
 ['car','moon','train','press','arch','screen'],
 ['sun','stage','satellite','train','bridge','ship'],
 ['moon','car','arch','pen','stage','book'],
 ['car','sun','ship','book','flask','podium'],
 ['camera','car','bridge','stage','ship','podium'],
 ['moon','car','rocket','book','train','ball'],
 ['press','bell','train','ship','tree','pen'],
 ['car','sun','satellite','arch','stage','scope'],
 ['car','pen','ship','press','ship','car'],
 ['moon','moon','bridge','sun','train','plane'],
 ['plane','car','train','book','satellite','podium'],
 ['sun','moon','coil','film','satellite','radio'],
 ['sun','moon','train','ship','satellite','plane'],
 ['car','moon','train','book','ship','ball'],
 ['moon','moon','camera','flower','arch','film'],
 ['satellite','moon','wheel','pen','screen','podium'],
 ['podium','car','train','wheel','bridge','scope'],
 ['car','sun','ship','tree','radio','train'],
 ['car','sun','bridge','book','car','podium'],
 ['book','sun','satellite','film','arch','screen'],
 ['coil','stage','train','screen','satellite','wheel'],
 ['car','sun','train','press','rocket','ship'],
 ['moon','moon','podium','rocket','film','plane']
];
export type Action='jump'|'press'|'surf'|'cast'|'recall'|'tune'|'hit'|'dash'|'align'|'finish'|'gather';
export interface Step{act:Action;label:Copy;element?:number}
export interface Page{day:string;gate:1|2|5|6;model:Model;steps:Step[];alternate?:Step[]}
export const pages:Record<string,Page>={};
const step=(act:Action,zh:string,en:string,element?:number):Step=>({act,label:L(zh,en),element});
const end=(zh:string,en:string)=>step('finish',zh,en);
const jump=step('jump','弹起升高镜头','Raise the lens with a bounce'),flat=step('press','摊开压平底片','Flatten the plate');
const align=step('align','让两道光重合','Align the two lights'),go=step('dash','冲过弯心','Dash through the bend');
const slide=step('surf','贴地滑过检修道','Slide down the pit lane'),lap=end('挥动方格旗','Wave the chequered flag');
const solo:Partial<Record<Model,Step[]>>={
 flask:[step('press','压下风箱','Press the bellows'),step('jump','弹起送出气泡','Bounce to release bubbles'),step('align','对准玻璃罩口','Line up the jar'),end('封存气样','Seal the sample')],
 ball:[step('surf','滑到接球点','Slide to receive'),step('jump','起跳拦网','Jump at the net'),step('hit','把球扣过球网','Spike over the net'),end('翻动记分牌','Flip the scoreboard')],
 camera:[flat,step('jump','弹起遮光板','Lift the shutter'),step('align','合上分镜框','Align the storyboard'),end('放映剪影','Show the shadows')],
 plane:[step('press','压下风洞开关','Start the wind tunnel'),step('dash','借风加速','Dash into the wind'),step('jump','抬起翼尖','Lift the wingtips'),end('记录升力','Record lift')],
 satellite:[step('jump','送出星点','Launch a star'),step('surf','滑入外圈','Glide to the outer orbit'),align,end('重排星图','Set the star chart')],
 podium:[go,step('jump','越过栏架','Clear the hurdle'),step('surf','滑过终点线','Slide across the line'),end('点亮跑道','Light the track')],
 book:[step('jump','翻开诗页','Turn a page'),step('press','压住书角','Hold the page'),step('align','补上最后一行','Align the last line'),end('装订诗册','Bind the poems')],
 coil:[step('press','压下电键','Close the switch'),step('jump','弹起磁芯','Lift the core'),step('align','让两环对齐','Line up both loops'),end('接通线圈','Connect the coils')]
};
for(const [day,year] of atlasRecords){
 if(!day.startsWith('08'))continue;
 const n=+day.slice(2),model=exhibits[n-1][0],turn=step('align','看准绿灯换挡','Shift on green');
 const race=[go,slide,step('jump','弹过路肩','Bounce over the kerb'),turn];
 const orbit=[jump,flat,align,step('surf','沿影带滑行','Glide along the shadow')];
 const steps=solo[model]??(model==='car'?[...race.slice(n%4),...race.slice(0,n%4),lap]:
  [...orbit.slice(n%3),...orbit.slice(0,n%3),model==='sun'?end('拓下日轮','Print the solar disc'):end('定格月影','Capture the lunar shadow')]);
 pages[day+'-'+year]={day,gate:1,model,steps};
}
const recall=step('recall','唤回分身','Call the clones home');
for(const [day,year,kind,,,,mode,e] of abilityRecords){
 if(!day.startsWith('08'))continue;
 const model=exhibits[+day.slice(2)-1][1];
 const tune=(i:number)=>step('tune','点亮属性灯','Light the element lamp',i);
 const duet=[step('cast','分身点亮左灯','Cast to light the left lamp'),step('cast','分身点亮右灯','Cast to light the right lamp')];
 const steps=kind==='memorial'?[...duet,...[1,2,3].map(i=>step('gather','拾起白花 '+i+'/3','Pick up white flowers '+i+'/3')),end('献花，敲响和平钟','Lay flowers and ring the peace bell')]:
 [...({
 relay:[step('cast','投分身守住远端','Cast to hold the far pad'),step('dash','沿检修桥冲刺','Dash across the service bridge'),tune(e),recall],
 duet:[...duet,step('press','摊开压下双印','Flatten to stamp both seals'),recall],
 circuit:[tune((e+1)%6),step('surf','滑到另一极','Slide to the other pole'),tune(e),step('press','压住两极','Bridge the contacts')],
 combo:[tune(e),step('hit','敲出第一拍','Strike the first beat'),step('jump','弹起接力','Bounce for the relay'),step('hit','敲出和声','Strike the harmony')],
 climb:[step('jump','跃上升降台','Bounce onto the lift'),step('dash','冲到观测点','Dash to the lookout'),tune(e)],
 tide:[tune(1),step('surf','顺风滑向浮标','Ride the wind to the buoy'),tune(0),step('jump','跃出水面取样','Leap out for a sample')]
 })[mode],model==='car'?lap:model==='rocket'?end('启动发射','Launch the rocket'):model==='stage'?end('奏响终止和弦','Play the last chord'):model==='pen'?end('落款','Sign the work'):end('印下观测记录','Stamp the observation')];
 pages[day+'-'+year]={day,gate:2,model,steps};
}
for(const {day,kind,goal,layout} of augustPilots){
 if(kind!=='skirmish'&&kind!=='rpg')continue;
 const gate=kind==='skirmish'?5:6,n=+day.slice(2),model=exhibits[n-1][gate-1];
 const [left,right]=layout.split('→')[1].trim().split('／');
 const route=(other:boolean)=>{
   const finish=end(goal,'Finish'),a=other?right:left,b=other?left:right;
   const leap=step('jump','跃过障碍','Jump over the barrier'),glide=step('surf','摊开穿过低门','Slide under the gate');
   if(gate===5)return [step('cast',a,'First beacon'),n%2?glide:leap,step('cast',b,'Second beacon'),recall,finish];
   return [step(other?'jump':'dash',a,other?'Outer route':'Inside route'),other?glide:leap,
    step('hit','看准绿段，击中陪练','Strike the sparring partner on green'),
    n%3===0?step('hit','再来一击','Strike once more'):step('dash','冲过最后一线','Dash across the line'),finish];
 };
 pages[day+'-'+kind]={day,gate,model,steps:route(false),alternate:route(true)};
}
export const augustField=(id:string)=>!!pages[id];
