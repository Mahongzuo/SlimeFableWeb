// 展具、舞台动作和路线为虚构。历史文本、来源、纪念品由原章节及模式提供。
import type {Field,FieldAction,FieldStep} from './january-field';

export const februaryFields:Record<string,Field>={};
const commands:Record<string,FieldAction>={
 c:'flat',g:'pin',t:'time',b:'bounce',s:'surf',e:'charge',d:'dash',j:'shot',h:'shield',a:'cast',x:'recall',r:'beat'
};
function add(id:string,gate:number,model:string,pattern:string,zh:string,en:string,family:Field['family']='history'){
 const labels=en.split('/');
 const steps:FieldStep[]=zh.split('/').map((label,i)=>[i===pattern.length?'finish':commands[pattern[i]],label,labels[i]]);
 februaryFields[id]={gate,model,steps,family};
}
const chapters=[
 ['0201-1944','grotto','csb','压稳画纸/铺开石青/挂起檐铃/点亮九层楼','Hold the paper/Spread the blue pigment/Hang the bell/Light the nine tiers'],
 ['0201-1960','diner','gcb','留下一席/铺平餐巾/点亮窗灯/守候平等席位','Save a seat/Smooth the napkin/Light the window/Keep a seat for equality'],
 ['0202-2018','satellite','ebt','接通测磁仪/展开双翼/捕捉脉冲/传回地磁图','Power the sensor/Unfold the panels/Catch a pulse/Send the field map'],
 ['0202-1901','violin','gcr','稳住谱架/压弦/合拍起弓/奏响终止和弦','Hold the score/Stop the string/Bow on the beat/Play the final chord'],
 ['0203-1899','tea','csb','托稳盖碗/沿杯沿注茶/揭盖闻香/为茶馆开席','Steady the cup/Pour along the rim/Lift the lid/Serve the tea'],
 ['0203-1488','ship','gbd','固定缆绳/升帆/借风过岬/落锚','Secure the line/Raise sail/Round the cape/Drop anchor'],
 ['0204-1996','ski','sbd','沿雪道滑行/越过雪坡/冲过旗门/点亮冰城','Glide down the slope/Clear the crest/Cross the gates/Light the ice city'],
 ['0204-1913','bus','gcb','留住车票/展平线路图/拉响车铃/点亮车厢','Keep the ticket/Unroll the route/Ring the bell/Light the bus'],
 ['0205-1994','meter','cet','稳住仪表/接通灯阵/对准指针/点亮海湾','Steady the dial/Power the lamps/Align the needle/Light the bay'],
 ['0205-1919','camera','gsb','架稳镜头/穿过胶片/打开遮光板/放映首帧','Brace the lens/Thread the film/Open the shutter/Project the first frame'],
 ['0206-1956','radio','ebr','接通话筒/升起天线/跟读最后一拍/播出四声','Connect the mic/Raise the aerial/Echo the beat/Broadcast the tones'],
 ['0206-1819','ship','sgb','引船进港/稳住系缆桩/升起港灯/开启商港','Guide the ship/Moor at the pier/Raise the lamp/Open the port'],
 ['0207-1923','stele','cgs','铺平素笺/守住灯座/沿铁轨送灯/静静献花','Lay the note/Hold the lamp/Carry light along the rails/Lay flowers in silence'],
 ['0207-1998','ski','bds','跃过坡顶/穿过旗门/滑入终点/点燃终点灯','Clear the crest/Pass a gate/Glide home/Light the finish'],
 ['0207-1885','desk','sgc','沿水纹取样/固定纸页/压平校样/印出书页','Follow the ripples/Pin the page/Smooth the proof/Print the page'],
 ['0208-2010','crown','gbs','托住斗拱/挑起飞檐/送入横梁/点亮东方之冠','Brace the bracket/Lift the eaves/Slide in the beam/Light the crown'],
 ['0208-1819','paint','cge','铺开画纸/稳住画架/接通展灯/装裱展签','Spread the paper/Brace the easel/Connect the lamp/Frame the caption'],
 ['0209-1981','dome','egt','接通观测灯/稳住探头/记录峰值/保存读数','Power the lamp/Steady the probe/Read the peak/Save the reading'],
 ['0209-1964','radio','bcr','拉起天线/按住调音盘/跟上鼓点/打开电视','Raise the aerial/Hold the dial/Follow the beat/Switch on the TV'],
 ['0210-589','bridge','gbs','稳住桥墩/抬起桥拱/合拢桥面/打开通途','Anchor the pier/Lift the arch/Join the deck/Open the road'],
 ['0210-1898','curtain','cgb','铺开台词本/系紧幕绳/拉起帷幕/印出最后一页','Open the script/Tie the rope/Raise the curtain/Print the last page'],
 ['0211-1897','press','gsc','压住字盘/送入纸张/压印辞页/装订成书','Hold the type/Feed the paper/Press the page/Bind the book'],
 ['0211-1990','gate','cbs','展平彩带/提起门栓/铺开归途/开启和解之门','Smooth the ribbon/Lift the latch/Lay a path home/Open the gate'],
 ['0212-1912','palace','gcb','稳住卷轴/展平文书/挂起晨灯/推开宫门','Hold the scroll/Smooth the page/Hang a lamp/Open the gates'],
 ['0212-1832','ship','dgb','顺流靠岸/抛锚/登上火山岩/记录群岛轮廓','Ride the current/Drop anchor/Climb the rock/Trace the islands'],
 ['0213-2025','camera','sbe','卷入胶片/提起光闸/点亮放映灯/投出海浪','Thread the film/Lift the shutter/Power the lamp/Project the waves'],
 ['0213-1633','orbit','cgt','展平星图/稳住目镜/记录星光/保存观测手记','Open the chart/Hold the eyepiece/Record starlight/Keep the notes'],
 ['0214-1950','train','gse','固定枕木/铺设铁轨/接通信号/发出通车信号','Brace the sleeper/Lay the rails/Power the signal/Signal departure'],
 ['0214-1912','canyon','dbs','穿过谷口/跃上岩脊/沿河绘界/展开红岩地图','Enter the canyon/Leap to the ridge/Trace the river/Open the map'],
 ['0215-1980','stamp','scb','铺匀红墨/压印邮票/揭起票角/盖下邮戳','Spread red ink/Print the stamp/Lift the corner/Stamp the postmark'],
 ['0215-1965','maple','gcb','系紧升绳/展平旗面/升起枫叶/点亮红白灯','Tie the cord/Spread the cloth/Raise the maple leaf/Light the lamps'],
 ['0216-1988','mill','cgs','铺开稿纸/稳住书角/沿田埂送稿/合上手稿','Unroll the paper/Hold the page/Carry the draft/Close the manuscript'],
 ['0216-1968','phone','ebt','接通线路/提起听筒/等候回铃/接听来电','Connect the line/Lift the receiver/Wait for the ring/Take the call'],
 ['0217-1956','rocket','sgb','展开蓝图/固定图角/升起模型/点亮飞天图','Unroll the plan/Pin the corner/Raise the model/Light the plan'],
 ['0217-1600','orbit','gcs','守住烛台/展平星图/描出星轨/点亮星海','Hold the candle/Spread the chart/Trace the orbit/Light the sky'],
 ['0218-2019','bridge','sge','移入桥面/固定主缆/接通桥灯/连起海湾','Slide in the deck/Secure the cable/Power the lights/Link the bay'],
 ['0218-1979','canyon','bcs','接住落雪/贴地留印/沿沙丘滑行/封存雪纹','Catch snow/Leave a print/Glide over a dune/Preserve the pattern'],
 ['0219-2001','mill','gbc','稳住测尺/托起稻穗/压平图纸/展示成果','Hold the ruler/Lift the grain/Smooth the plans/Display the work'],
 ['0219-1473','orbit','sbt','推动星盘/托起行星/对齐日心/合拢光环','Turn the dial/Lift the planet/Align with the sun/Close the ring'],
 ['0219-1899','paint','bgc','升起画框/固定画布/展平画面/点亮展台','Raise the frame/Fasten the canvas/Smooth the surface/Light the exhibit'],
 ['0220-1985','dome','sbg','沿冰面送材/架起屋顶/固定风绳/点亮极地站','Glide over ice/Lift the roof/Secure the guy rope/Light the station'],
 ['0220-1902','camera','gct','稳住三脚架/压平底片/等待山影/按下快门','Brace the tripod/Flatten the plate/Wait for shadows/Release the shutter'],
 ['0221-1952','desk','csg','展开宣纸/沿砚磨墨/固定稿角/落笔成篇','Unroll the paper/Grind ink/Pin the draft/Finish the page'],
 ['0221-1885','stele','sgb','移入基石/稳住石塔/升起顶石/点亮塔尖','Move the base/Brace the tower/Lift the capstone/Light the tip'],
 ['0222-1925','bridge','cgb','贴水量深/固定水尺/提起闸门/引水入渠','Read the depth/Anchor the gauge/Lift the gate/Fill the channel'],
 ['0222-1732','plans','bgs','提起卷尺/钉住图纸/沿田界描线/卷起测绘图','Lift the tape/Pin the plan/Trace the field/Roll the map'],
 ['0223-1998','orbit','ebt','开启望远镜/升起星标/对准微光/标注星名','Power the telescope/Raise the marker/Align the glint/Name the star'],
 ['0223-1455','press','sgc','送入铅字/稳住版框/压下印床/揭起书页','Feed the type/Brace the frame/Press the sheet/Lift the page'],
 ['0224-1924','sub','cse','潜入水下/沿水线滑行/接通仪表/记录深度','Dive/Glide underwater/Power the gauge/Log the depth'],
 ['0224-1607','violin','gbr','固定琴弦/升起幕布/拨弦应拍/奏出终曲','Secure the strings/Raise the curtain/Pluck on cue/Play the finale'],
 ['0225-1980','desk','gcb','固定名册/展平证书/挂起银章/颁发奖学金','Pin the list/Smooth the certificate/Hang the medal/Award the scholarship'],
 ['0225-1841','paint','bsc','接住日光/推开颜料/压印色版/装裱画作','Catch sunlight/Spread the paint/Press the print/Frame the painting'],
 ['0226-1915','prism','egt','点亮光源/稳住棱镜/对齐光谱/投出彩光','Power the lamp/Steady the prism/Align the spectrum/Project the colours'],
 ['0226-1802','desk','cbr','展平校样/提起活字/按节拍落印/印出书页','Smooth the proof/Lift the type/Print on cue/Release the sheet'],
 ['0227-2022','rocket','geb','稳住发射架/接通星载灯/展开星群/送入轨道','Brace the gantry/Connect the lights/Release the cluster/Enter orbit'],
 ['0227-1900','hall','cgb','展平议程/固定钟座/跃起敲钟/开启会议','Unroll the agenda/Hold the bell/Jump to the chime/Open the meeting'],
 ['0228-1901','gong','bcr','升起铜锣/压住鼓面/应拍敲锣/奏响终止和弦','Raise the gong/Mute the drum/Strike on cue/Play the closing chord'],
 ['0228-1922','ship','csb','贴水听潮/沿河滑行/升起船帆/点亮河岸','Listen to the tide/Follow the river/Hoist the sail/Light the banks'],
 ['0229-2008','plane','esb','接通跑道灯/沿跑道滑行/跃起离地/放行航班','Power the lights/Taxi down the runway/Take off/Clear the flight'],
 ['0229-1792','keys','gcr','固定乐谱/按住低音/合拍奏出高音/奏响闰日序曲','Pin the score/Hold the bass/Play the high note/Play the overture']
];
let prior='';
for(const [id,model,keys,zh,en] of chapters){
 const day=id.slice(0,4);
 add(id,day===prior?2:1,model,keys,zh,en);
 prior=day;
}


// Each row also supplies the moving centrepieces for defence and match.
export const exhibits=[
 'desk camera satellite curtain','train desk reeds mill','lander violin satellite ski','flame plane ski ski',
 'lander gear orbit ski','flame diner rocket ski','satellite desk satellite ski','ship meter ski curling',
 'plane orbit court gong','flame camera prism chess','meter prism satellite ski','ship keys lander flame',
 'camera ski rocket ski','phone orbit radio ski','stele diner helix ski','palace gear orbit gong',
 'ship gear satellite court','meter orbit lander ski','radio satellite rocket ski','orbit museum ski flame',
 'train camera press type','radio keys mill hockey','gear ship orbit gear','gear desk radio screen',
 'flame violin orbit ski','canyon radio screen gear','meter desk screen mill','helix prism record hockey','gear gong type skytree'
].map(row=>row.split(' '));
const pairs=[
 '遥测/Telemetry','湿地/Wetland','交会/Rendezvous','雪车/Bobsled','金星/Venus','回收/Landing','捕尘/Dust','短道/Track','排球/Volley',
 '日冕/Corona','测控/Radio','着陆/Landing','分离/Release','电路/Circuit','双链/Helix','卫星/Moon','轨道/Orbit','导航/Guidance','测风/Wind',
 '冰舞/Skating','套色/Print','牧场/Pasture','星光/Starlight','脉冲/Pulse','火星/Mars','超链接/Link','联机/Cable','光轨/Disc','穿孔卡/Card'
];
const finals=[
 '点亮阁楼窗灯/拉开大幕','对齐日影/记录晴影','冲过旗门/按停计时钟','迎风跃起/亮出落点','转入内弯/点亮冰环',
 '冲出回转门/拉响终点铃','跟上鼓点/点亮冰馆','推出冰壶/定格圆心','敲响大鼓/点亮场馆','推兵到底线/按下棋钟',
 '滑入冰槽/冲过终点','接通火种/点燃火盆','穿过冰门/点亮原木馆','跃出跳台/记录落点','腾空转身/照亮大跳台',
 '抢答/按下答铃','跃起投篮/翻开记分牌','绕过防守/点亮转播屏','旋转落冰/完成谢幕','接住灯光/升起柳枝',
 '接住回声/点亮母语墙','射向空侧/点亮记分牌','压下活塞/启动飞轮','接通屏幕/点亮工作台','接住旗杆/完成交接',
 '压紧铆钉/收起工装','穿过麦浪/送回笔记','打出金球/鸣响终场铃','升起天线/点亮晴空塔'
];
const english=[
 'Light the attic/Raise the curtain','Align the shadow/Log the shade','Pass the gate/Stop the clock','Jump into the wind/Show the landing','Take the inside/Light the rink',
 'Exit the slalom/Ring the bell','Follow the drums/Light the hall','Deliver the stone/Mark the centre','Strike the drum/Light the arena','Advance the pawn/Press the clock',
 'Slide into the chute/Cross the line','Carry the spark/Light the cauldron','Pass the gate/Light the hall','Leap off the ramp/Mark the landing','Spin in the air/Light the jump',
 'Buzz in/Ring the bell','Shoot the ball/Show the score','Slip past the guard/Light the screen','Land the spin/Take a bow','Catch the light/Raise the branches',
 'Catch an echo/Light the wall','Shoot past the keeper/Light the scoreboard','Press the piston/Start the flywheel','Connect the screen/Light the desk','Catch the pole/Pass the flag',
 'Press the rivet/Fold the workwear','Cross the wheat/Deliver the notes','Take the shot/Sound the horn','Raise the aerial/Light the tower'
];
const sequences=['hbr','cbt','sdb','sbb','dsj','bsd','shr','cdj','bhr','cdt','dsj','ebse','dbs','hsb','sdb','ber','cdj','sdj','sbr','dsb','hbr','cdj','cbet','cse','sdb','sgc','hsd','dcj','cgb'];
const moves:Partial<Record<FieldAction,string[]>>={
 flat:['压低重心','Get low'],surf:['沿光轨滑行','Ride the trail'],bounce:['弹过光环','Leap through the ring'],
 pin:['分身稳住底座','Brace the base'],charge:['接通指示灯','Power the light'],shield:['伏身避开波纹','Duck under the wave'],
 dash:['向另一侧滑步','Dash across'],beat:['踏准节拍','Hit the beat'],time:['对准刻度','Align the dial']
};
exhibits.forEach(([, ,relay,arena],index)=>{
 const day='02'+String(index+1).padStart(2,'0'),[zh,en]=pairs[index].split('/');
 const mid=['ski','court'].includes(relay)?'b':['helix','screen','type','radio','record'].includes(relay)?'e':index%2?'c':'s';
 const [verb,action]=moves[commands[mid]]!;
 add(day+'-skirmish',5,relay,'g'+mid+'ax',zh+' · 分身压住首座/'+verb+'/投向对面接应座/收回两道印记/点亮'+zh+'标记',
   en+' · Pin the first pad/'+action+'/Cast to the far pad/Recall both prints/Light the '+en.toLowerCase()+' markers','relay');
 const seq=sequences[index],prep=Array.from(seq.slice(0,-1),key=>moves[commands[key]]!);
 add(day+'-rpg',6,arena,seq,[...prep.map(m=>m[0]),finals[index]].join('/'),[...prep.map(m=>m[1]),english[index]].join('/'),
   ['court','hockey','curling'].includes(arena)?'sport':seq.endsWith('r')?'echo':arena==='ski'?'slalom':'workshop');
});
