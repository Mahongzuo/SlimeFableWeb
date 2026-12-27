// 仅展品、操作与场内路线为虚构。事实、纪念品和存档仍由原登记提供。
export type FieldAction='bounce'|'surf'|'pin'|'jump'|'flat'|'time'|'climb'|'glide'|'slide'|'charge'|'cast'|'recall'|'dash'|'beat'|'shield'|'shot'|'finish';
export type FieldStep=[FieldAction,string,string];
export type Family='slalom'|'history'|'relay'|'sport'|'echo'|'orbit'|'workshop';
export interface Field {gate:number;model:string;family:Family;steps:FieldStep[]}
export const fields:Record<string,Field>={};
const verbs:Record<string,FieldAction>={g:'pin',j:'jump',c:'flat',t:'time',w:'climb',f:'glide',s:'slide',e:'charge'};
function story(id:string,gate:number,model:string,pattern:string,labels:string,english:string){
 const en=english.split('/');
 fields[id]={gate,model,family:'history',steps:labels.split('/').map((label,i)=>[verbs[pattern[i]]??'finish',label,en[i]])};
}
story('0111-1868',1,'hall','gwj','固定钟索/攀上钟楼台阶/跃击钟槌/敲响校钟','Secure the cord/Climb the belfry steps/Jump to the hammer/Ring the school bell');
story('0111-1787',2,'orbit','ctj','压低目镜/守候第一颗卫星/捕捉第二点光/刻下双星位置','Lower the eyepiece/Track the first moon/Catch the second glint/Mark both moons');
story('0112-1980',1,'dome','sgj','推送雪橇/稳住冰尺/挂起风向带/记录冰面读数','Push the sled/Hold the ice rule/Attach the streamer/Log the reading');
story('0112-1908',2,'eiffel','wgt','攀上信号台/固定馈线/截取电波/发出跨洋电讯','Climb the signal deck/Secure the feed/Tune the signal/Transmit overseas');
story('0113-1906',1,'type','ssg','推入声母铜块/推入韵母铜块/锁住滑轨/压印拼音字盘','Slide in the initial/Slide in the final/Lock the rails/Print the syllable');
story('0113-1898',2,'press','gcs','稳住报角/压平头版/推过油墨辊/揭开头版','Hold the corner/Flatten the front page/Roll the ink/Lift the page');
story('0114-1956',1,'plans','cgj','展开底图/压住图角/悬挂蓝图/点亮科学展台','Unroll the plan/Pin the corner/Hang the blueprint/Light the exhibit');
story('0114-1891',2,'desk','sjc','推齐铅字/取下校样/展平书页/合订随笔','Align the type/Take the proof/Smooth the page/Bind the essays');
story('0115-1955',1,'meter','egc','雷能启动计数器/固定探头/贴地读取矿标/存入观察记录','Power the counter/Steady the probe/Read the sample/Store the reading');
story('0115-1759',2,'museum','wgs','攀上阅览回廊/分身按下左门栓/推开右侧门栓/开启博物馆','Climb to the gallery/Hold the left latch/Slide the right bolt/Open the museum');
story('0116-1885',1,'desk','gct','压住窗边稿纸/铺开小品稿/等灯影落在书签/夹好灯下小品','Hold the paper/Smooth the essay/Wait for the lamplight/Bookmark the essay');
story('0116-1605',2,'windmill','gtc','扣住印框/等风车叶片带动印辊/摊开压印/翻开初版本','Latch the frame/Time the windmill roller/Press the sheet/Open the first edition');
story('0117-2010',1,'rocket','gjt','接稳脐带缆/装上星罩/对准发射窗/点亮北斗航迹','Secure the cable/Fit the fairing/Find the launch window/Light the orbit');
story('0117-1600',2,'curtain','wjg','登上侧台/挂起幕布/固定配重/拉开剧场帷幕','Climb the wings/Hook the curtain/Pin the counterweight/Open the stage');
story('0118-2005',1,'dome','wcg','攀上冰坡/铺平测量垫/立稳测标/点亮冰穹观测舱','Climb the ice shelf/Flatten the mat/Steady the mast/Light the ice station');
story('0118-1778',2,'ship','gst','锁住海图/推移测向尺/对准岛岸/描出航迹','Hold the chart/Slide the rule/Align the coast/Trace the voyage');
story('0119-1918',1,'hall','jgc','取下校刊/压住展页/抚平页边/揭开红楼书页','Reach the journal/Pin the page/Smooth the edge/Reveal the page');
story('0119-1809',2,'raven','gtj','固定窗栓/等钟摆过中线/接住黑羽/点亮午夜书灯','Pin the latch/Watch the pendulum/Catch the feather/Light the midnight lamp');
story('0120-1908',1,'bridge','gws','分身锁定悬臂/攀上铆接平台/推合桥节/放行电车','Anchor the cantilever/Climb the rivet deck/Join the span/Release the tram');
story('0120-1265',2,'museum','gjs','稳住卷轴/取下议事册/推进长桌/展开议事记录','Anchor the scroll/Fetch the ledger/Slide the table/Unroll the minutes');
story('0121-1996',1,'station','stj','推合道岔/等待通行灯/挂上站牌/发出列车','Slide the points/Wait for the signal/Hoist the sign/Dispatch the train');
story('0121-1954',2,'sub','gsc','锁住缆桩/推开船坞门/压下浮舱阀/释放下水缆','Secure the mooring/Slide the dock gate/Press the ballast valve/Release the line');
story('0122-1917',1,'meter','cgt','铺开观察页/稳住镜架/校准目镜/合上研习册','Smooth the notes/Hold the stand/Tune the lens/Close the notebook');
story('0122-1788',2,'ship','gjc','稳住风帆/接住诗页/抚平诗行/装订远航诗笺','Hold the sail/Catch the verse/Smooth the lines/Bind the poems');
story('0123-2004',1,'orbit','fjg','顺风绕月/接入着陆舱/固定返回舱/连起三段月轨','Glide around the Moon/Fit the lander/Hold the capsule/Join three arcs');
story('0123-1783',2,'desk','wjc','攀上书阁/取下红黑书签/铺平书页/合起双色书卷','Climb the stacks/Get the two-tone ribbon/Smooth the paper/Close the volume');
story('0124-1957',1,'plans','gsj','压住名册/推齐展板/挂起奖章/揭开奖章柜','Pin the register/Slide the panel/Hang the medal/Reveal the case');
story('0124-1908',2,'camp','sjg','推拢柴枝/挂上营灯/拉住帐绳/点亮山野营火','Gather logs/Hang the lantern/Anchor the tent/Light the campfire');
story('0125-1937',1,'eiffel','gew','固定天线/接通电源/攀上发报台/送出电讯','Fix the antenna/Power the set/Climb to the sender/Send the message');
story('0125-1924',2,'flame','scj','推开起跑闸/压低滑行/跃过冰道线/按下终点计时','Open the gate/Get low on the ice/Jump the line/Stop the clock');
story('0125-1736',2,'orbit','gtt','稳定第一颗星/等第二颗星入轨/截取平动点/锁定三体平衡','Pin the first body/Align the second/Find the balance point/Lock the orbit');
story('0126-2013',1,'plane','wgf','登上试飞塔台/固定风向标/借风滑翔/放飞鲲鹏','Climb the tower/Hold the windsock/Glide downwind/Clear for takeoff');
story('0126-1788',2,'ship','wsg','登上栈桥/推开跳板/系稳船缆/展开港湾航图','Climb the pier/Push the gangway/Moor the ship/Open the chart');
story('0127-1964',1,'bridge','sgj','推合桥面/锁定桥头/挂起双城灯/点亮两岸','Fit the deck/Lock the abutment/Hang the lantern/Light both shores');
story('0127-1756',2,'keys','jjc','弹响低音/跃上高音/摊开延长尾音/奏出终曲','Sound the bass/Strike the high note/Sustain the last note/Play the finale');
story('0128-1956',1,'type','csg','展开字表/推入字模/压紧版框/印出字表','Open the chart/Slide in type/Latch the frame/Print the chart');
story('0128-1887',2,'keys','gjc','分身保持和弦/跳奏旋律/压住延音踏板/奏响夜曲','Hold the chord/Jump to play the tune/Hold the pedal/Play the nocturne');
story('0129-1984',1,'rocket','ejg','接通电路/安装星体/固定支架/放飞卫星','Supply power/Join the payload/Hold the cradle/Launch the satellite');
story('0129-1866',2,'keys','cjt','展平琴谱/弹响起音/候准末拍/合起乐章','Smooth the score/Strike the first note/Time the downbeat/Close the score');
story('0130-1865',1,'deer','cgj','伏低辨认蹄印/固定观测镜/登高寻找鹿角/拓下麋鹿足迹','Read the tracks/Steady the lens/Spot antlers above/Copy the tracks');
story('0130-1948',2,'flame','wfj','登上雪坡/滑翔过雪谷/跳接火种/点燃圣火台','Climb the ridge/Glide over the valley/Catch the spark/Light the cauldron');
story('0131-1949',1,'gate','ggs','稳住左门轴/固定右门轴/推开门闩/开启古城晨光','Hold the left hinge/Anchor the right hinge/Slide the bolt/Open the city gates');
story('0131-1958',2,'rocket','jjg','低重力接合箭体/低重力装上卫星/稳住测绘仪/开始轨道测绘','Join the booster/Fit the satellite/Brace the sensor/Start orbital mapping');

const relays='lighthouse ship gear field sub keys ship court screen orbit station plane orbit screen eiffel desk court desk raven keys pipes'.split(' ');
const actions='court gear orbit dome orbit orbit plans orbit press canyon desk screen curtain court camp ship orbit plans orbit dress curtain paint orbit tennis orbit keys gate desk bells field'.split(' ');
// The payoff is specific to the object on stage, including both sports on different dates.
const finales=[
 '翻开三分记分板|Reveal the three-pointer','转动螺旋纸带|Turn the paper spiral','定格弧浪边缘|Capture the bow wave',
 '打开雪原仪器舱|Open the ice station','记录彗核投影|Record the comet shadow','合拢双色透镜|Close the two lenses',
 '完成粉笔轨迹|Complete the chalk path','描出盔形光晕|Trace the luminous shell','揭开报纸白边|Lift the newspaper margin',
 '标记峡谷回声|Map the canyon echo','装订雪橇书页|Bind the sled pages','展开第四格|Reveal the fourth panel',
 '拉开第三幕|Raise the third curtain','解开篮底绳扣|Release the basket cord','合起脚印簿|Close the tracks notebook',
 '送出船坞画页|Send the dock panel','记录绿帘边界|Trace the green curtain','放好画框里的苹果|Set the apple in its frame',
 '拼合双弧光迹|Join the two arcs','转动裁缝人台|Turn the dress form','完成镜厅谢幕|Bow in the mirror hall',
 '给巴黎画布落款|Sign the Paris painting','标记行星倾角|Mark the axial tilt','翻开赛点记分牌|Reveal the match score',
 '点亮双星轨迹|Light both orbits','翻转镜面棋盘|Turn the mirror board','拓下城墙夯纹|Print the wall texture',
 '合上朗读本|Close the reading book','奏响编钟尾音|Strike the last chime','翻开第二节比分|Reveal the second quarter'
];
const junctions=[
 '海岸灯塔|Coastal beacon','双件货架|Twin cradle','进位齿轮|Carry gear','十码线|Ten-yard line','样品舱|Sample pod',
 '冰上接力板|Ice board','双帆桅杆|Twin masts','半场接应点|Half-court pass','桌面窗口|Desktop window','对接环|Docking ring',
 '城市路标|City marker','双层客舱|Upper deck','三星观测窗|Triple window','像素屏|Pixel panel','通话塔|Phone tower',
 '湖岸书箱|Book chest','底线网柱|Baseline post','索引书架|Index shelf','黑羽窗台|Raven window','屋顶音轨|Rooftop track','立面彩管|Facade pipes'
];
for(let i=2;i<=31;i++){
 const day='01'+String(i).padStart(2,'0');
 const family=[2,15,25,31].includes(i)?'sport':[11,22,29,30].includes(i)?'echo':[4,5,6,7,9,18,20,24,26].includes(i)?'orbit':'workshop';
 const sets:Record<string,FieldStep[]>={
   sport:[['flat','压低重心，诱导拦截','Draw the defender low'],['dash','滑步换到空侧','Cut to the open side'],['shot',i===31?'冲过端区线':i===25?'迎球回击':'跃起投篮',i===31?'Cross the end line':i===25?'Return the ball':'Jump shot']],
   echo:[['jump','跳过低声波','Jump the low wave'],['shield','伏低让过高声波','Duck under the high wave'],['beat','按回声的节拍应答','Answer on the echo']],
   orbit:[['shield','蓄盾穿过扫光','Shield through the sweep'],['dash','滑过光束缺口','Dash through the gap'],['beat','反射光束','Reflect the beam']],
   workshop:[['flat','压下底座锁扣','Release the base latch'],['jump','跃起松开上扣','Free the upper latch'],['time','等齿轮缺口对齐','Align the gear teeth']]
 };
 const [name,en]=finales[i-2].split('|');
 const end:FieldStep=['finish',name,en];
 fields[day+'-rpg']={gate:6,model:actions[i-2],family,steps:[...sets[family],...sets[family],end]};
 if(i<11)continue;
 const [site,siteEn]=junctions[i-11].split('|');
 const cast:FieldStep=['cast','越过挡板，投向'+site,'Cast past the screen to the '+siteEn.toLowerCase()];
 const brace:FieldStep=['pin','分身留守铜座','Anchor the copper pad'];
 const back:FieldStep=['recall','站在汇合点收回两团分身','Recall both clones at the junction'];
 const relay:FieldStep=i%3===0?['time','校准折射镜','Align the reflector']:i%3===1?['climb','攀上瞭望台','Climb to the lookout']:['flat','压低身体打开侧窗','Lower the side window'];
 fields[day+'-skirmish']={gate:5,model:relays[i-11],family:'relay',steps:[brace,relay,cast,back,['finish','接通'+site,'Activate the '+siteEn.toLowerCase()]]};
}

