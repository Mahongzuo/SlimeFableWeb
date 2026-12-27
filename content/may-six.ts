// The miniature sets and the actions on them are fictional. Facts stay in the original records.
const days=[
 ['0501-2008','0501-1825','duet','bridge orbit grove obelisk grove dome'],
 ['0502-1944','0502-1999','circuit','camera racer flame reactor satellite plane'],
 ['0503-1715','0503-1993','relay','eclipse paint rocket orbit flame dome'],
 ['0504-1761','0504-1969','combo','eclipse racer hall pagoda bridge museum'],
 ['0505-1996','0505-1833','tide','racer plans plane rocket satellite pipes'],
 ['0506-1871','0506-1716','climb','keys eclipse gear train satellite post'],
 ['0507-1840','0507-1812','combo','pipes desk museum camp rocket keys'],
 ['0508-1962','0508-1724','tide','paint eclipse flame capsule satellite lantern'],
 ['0509-2005','0509-1967','relay','bird eclipse satellite satellite radio bells'],
 ['0510-1899','0510-1808','duet','paint eclipse satellite museum rocket train'],
 ['0511-1975','0511-1904','climb','racer paint screen press pagoda drum'],
 ['0512-1943','0512-1725','circuit','camera eclipse camp car eclipse lantern'],
 ['0513-1952','0513-2004','circuit','desk paint radio museum rocket desk'],
 ['0514-1790','0514-1876','climb','eclipse paint hall bridge satellite orbit'],
 ['0515-1957','0515-1798','tide','paint eclipse rover tractor satellite orbit'],
 ['0516-1941','0516-1999','combo','press racer grove reactor train camera'],
 ['0517-1987','0517-2000','duet','racer paint radio satellite satellite radio'],
 ['0518-1969','0518-2011','relay','racer camera ship ship museum museum'],
 ['0519-1985','0519-1996','tide','eclipse racer camp rover satellite train'],
 ['0520-1952','0520-1799','duet','paint desk bridge museum satellite meter'],
 ['0521-1993','0521-1978','climb','eclipse racer satellite cup satellite plane'],
 ['0522-1859','0522-1813','relay','desk keys rover grove ship grove'],
 ['0523-1993','0523-1991','circuit','racer paint camp train press grove'],
 ['0524-1951','0524-1910','combo','loom eclipse radio lighthouse gear radio'],
 ['0525-1975','0525-1770','relay','racer eclipse camp satellite screen orbit'],
 ['0526-1994','0526-1963','circuit','paint racer hall train grove racer'],
 ['0527-1816','0527-1951','combo','eclipse racer camp camp lantern bridge'],
 ['0528-2015','0528-1733','tide','car eclipse plane desk plane grove'],
 ['0529-1960','0529-1985','duet','racer camera rocket gate rocket camp'],
 ['0530-1779','0530-1999','climb','eclipse racer rocket gear gear racer'],
 ['0531-1981','0531-1819','circuit','racer desk satellite satellite rocket clock'],
] as const;
export type MayAction='jump'|'press'|'beat'|'cast'|'dash'|'water'|'wind'|'power'|'choose'|'finish';
export type MayGate=1|2|3|4|5|6;
export interface MaySpec {day:string;gate:MayGate;model:string;actions:MayAction[];variant:string}
export const mayGates:Record<string,MaySpec|undefined>={};
const drills:Record<typeof days[number][2],MayAction[]>={
 duet:['cast','cast','press'],circuit:['power','dash','power'],relay:['cast','dash','press'],
 combo:['beat','jump','beat'],tide:['wind','dash','water'],climb:['jump','dash','jump']
};
const scenes:Record<string,MayAction[]>={
 bridge:['jump','cast','press'],racer:['dash','jump','dash'],eclipse:['press','jump','beat'],
 camera:['press','cast','beat'],paint:['water','dash','press'],bird:['wind','jump','cast'],
 keys:['jump','beat','press'],pipes:['press','beat','jump'],desk:['cast','dash','press'],
 press:['dash','press','beat'],loom:['cast','dash','cast'],car:['jump','dash','press']
};
for(const [one,two,skill,models] of days){
 const day=one.slice(0,4),list=models.split(' ');
 [one,two,...['defense','match','skirmish','rpg'].map(m=>day+'-'+m)].forEach((id,i)=>{
   const gate=(i+1) as MayGate,model=list[i];
   const relay:MayAction[][]=[['cast','dash','cast','cast','cast'],['cast','cast','jump','cast','cast'],['cast','press','cast','cast','cast']];
   const path:MayAction[][]=[['choose','beat','dash','beat'],['choose','beat','cast','beat'],['choose','dash','beat','beat']];
   const actions=[scenes[model],drills[skill],[],[],relay[+day%3],path[+day%3]][i];
   mayGates[id]={day,gate,model,variant:gate===2?skill:model,actions:actions.length?[...actions,'finish']:[]};
 });
}
export const verbs:Record<MayAction,[string,string]>={
 jump:['弹跳摘星','Jump for the star'],press:['摊开压印','Flatten to stamp'],beat:['击中节拍','Strike on the beat'],
 cast:['投分身点灯','Light a beacon with a clone'],dash:['沿光轨滑行','Slide down the trail'],
 water:['注入水元素','Infuse water'],wind:['吹起风帆','Raise the sail'],power:['接通雷电','Power the circuit'],
 choose:['选择身法','Choose a move'],finish:['点亮展台','Light the display']
};
const finales:Record<string,[string,string]>={
 bridge:['合拢桥面','Join the spans'],racer:['挥动方格旗','Wave the checkered flag'],eclipse:['合拢光环','Align the halo'],
 camera:['按下快门','Release the shutter'],paint:['揭开展画','Unveil the painting'],bird:['放飞铜鸟','Release the bird'],
 keys:['奏响尾声','Play the coda'],pipes:['奏响尾声','Play the coda'],desk:['翻到末页','Turn the last page'],press:['印出末页','Print the last page'],
 loom:['收起织样','Roll up the fabric'],car:['点亮车灯','Turn on the lights'],clock:['敲响大钟','Ring the bell'],
 rocket:['点火升空','Lift off'],satellite:['展开双翼','Deploy the panels'],plane:['迎风起飞','Take off'],train:['发车','Send off the train'],
 grove:['唤醒花林','Wake the grove'],radio:['送出信号','Send the signal'],ship:['启航','Set sail'],orbit:['启动星盘','Start the orrery']
};
export function mayVerb(s:MaySpec,action:MayAction){
 if(s.gate===6&&action==='beat')return ['回击光球','Return the pulse'] as [string,string];
 if(s.gate===1){
   const special:Record<string,Partial<Record<MayAction,[string,string]>>>={
     racer:{dash:['加速过弯','Boost through the bend'],jump:['越过路肩','Hop the curb']},
     eclipse:{press:['稳住镜座','Set the mount'],jump:['摘取光斑','Catch the glint'],beat:['对齐月影','Align the shadow']},
     camera:{press:['压稳脚架','Steady the tripod'],cast:['点亮补光灯','Light the flash'],beat:['锁定焦点','Lock focus']},
     desk:{cast:['蘸墨','Dip in ink'],dash:['铺开稿纸','Unroll paper'],press:['压平书页','Press the page']},
     paint:{water:['润湿画纸','Wet the paper'],dash:['拖出笔触','Paint a stroke'],press:['盖上印章','Stamp the print']},
     bridge:{jump:['跃上桥头','Hop to the span'],cast:['试亮桥灯','Test the lamp'],press:['压紧铆钉','Set the rivet']},
     keys:{jump:['跳上琴键','Jump on a key'],beat:['接上节拍','Keep the beat'],press:['踩住踏板','Hold the pedal']}
   };
   const verb=special[s.model]?.[action];if(verb)return verb;
 }
 return action==='finish'?(finales[s.model]??verbs.finish):verbs[action];
}
