// Fictional interactive exhibits. Historical text and keepsakes stay in the calendar.
export type Move='cast'|'press'|'leap'|'pulse'|'charge'|'recall'|'finish'|'choose'|'beat';
export type Step=[Move,string,string];
export interface Exhibit {gate:number;model:string;steps:Step[]}
export const exhibits:Record<string,Exhibit>={};
const verbs:Record<string,Move>={g:'cast',c:'press',j:'leap',f:'pulse',v:'charge'};
function pair(day:number,cn:string,other:string){
 for(const [i,line] of [cn,other].entries()){
  const [year,model,pattern,labels,names]=line.split('|');
  const english=names.split('/');
  exhibits['03'+String(day).padStart(2,'0')+'-'+year]={gate:i+1,model,steps:labels.split('/').map((label,j)=>[verbs[pattern[j]]??'finish',label,english[j]])};
 }
}
pair(1,'138|bronze|gcf|固定铜座/压稳仪身/接住落丸/启验地动仪|Brace the base/Steady the vessel/Catch the bead/Test the seismoscope','1445|paint|cgj|铺平画纸/定住画框/摘一束晨光/揭开画布|Smooth the paper/Pin the frame/Catch the dawn/Unveil the canvas');
pair(2,'846|gate|gcj|守住宫门/压平诏纸/挑起灯穗/展开长卷|Hold the gate/Flatten the scroll/Lift the tassel/Unroll the scroll','1933|film|cvf|压住胶片/接通放映灯/对准画格/放映剪影|Hold the film/Power the lamp/Align a frame/Run the silhouettes');
pair(3,'1990|camp|jcg|跃过冰隙/压实雪印/固定营绳/升起营灯|Leap the crevasse/Pack the snow/Anchor the rope/Light the camp','1847|phone|gvc|固定话筒/接通铜线/稳住振膜/送出声音|Hold the receiver/Power the wire/Steady the membrane/Send a sound');
pair(4,'581|gate|cgj|铺开坊图/定下城角/挑起檐铃/打开城门|Spread the plan/Mark a corner/Lift the chime/Open the gate','1890|bridge|gjf|稳住桥墩/跃上桁架/对准铆钉/合拢桥跨|Brace the pier/Leap the truss/Line up the rivet/Join the spans');
pair(5,'1920|lotus|jcg|接住花瓣/压平信纸/留住叶影/装订草木札|Catch a petal/Press the page/Pin a leaf/Bind the notes','1827|orbit|gcv|固定星盘/摊开星图/点亮电池/点亮双星|Hold the dial/Spread the chart/Power the cell/Light both stars');
pair(6,'1946|desk|cgj|铺开书页/夹住讲稿/点亮窗灯/打开书房|Lay out pages/Clip the notes/Light the window/Open the study','1869|type|gcj|留出空格/排平元素卡/补齐图块/展开周期表|Reserve a gap/Align the cards/Add a tile/Reveal the table');
pair(7,'1845|ship|gcj|固定龙骨/压好图纸/升起船帆/放船下水|Brace the keel/Flatten the plans/Lift the sail/Launch the ship','1872|paint|jcf|采下色块/铺开格线/敲响色格/挂起画作|Pick a color/Spread the grid/Tap a square/Hang the picture');
pair(8,'1958|plans|gcg|留住第一印/压下第二印/固定印框/揭开双印|Hold the first seal/Press the second/Pin the frame/Reveal both seals','1817|hall|cgj|压平章程/夹住纸页/敲响铜铃/打开大厅|Flatten the charter/Clip the pages/Ring the bell/Open the hall');
pair(9,'1978|desk|gjf|占好实验席/摘下星标/对准刻度/点亮讲台|Hold the bench/Collect the star/Align the dial/Light the desk','1454|ship|jcg|升帆/铺开海图/定住航标/描出海岸|Raise sail/Spread the chart/Set a buoy/Trace the coast');
pair(10,'1924|desk|jcg|踏浪取样/压平稿纸/留住墨印/合起书册|Sample the waves/Press the page/Pin the ink/Close the book','1876|phone|gcv|架好听筒/稳住振膜/接通电流/传出第一声|Set the handset/Hold the diaphragm/Connect power/Send a voice');
pair(11,'1943|plans|cgc|展平纸卷/固定页角/压稳印章/封存文书|Spread the scroll/Pin the corner/Press the seal/File the papers','1702|press|gcf|固定字盘/压印报头/对准滚筒/取出日报|Hold the type/Print the header/Align the roller/Take the paper');
pair(12,'1898|keys|cjf|铺平五线谱/接住音符/合上节拍/奏响词稿|Flatten the score/Catch a note/Match the beat/Play the score','1930|canyon|gcj|标出行程/压出足印/跨过盐滩/收起行囊|Mark the path/Make a footprint/Cross the salt flats/Pack the bag');
pair(13,'1084|lotus|gjc|系住小舟/摘下莲瓣/铺平词笺/展开荷塘|Moor the boat/Pick a petal/Press the verse/Unfold the pond','1781|scope|cgf|铺平星图/固定镜架/对准亮点/标记新行星|Spread the chart/Brace the mount/Focus the dot/Mark the planet');
pair(14,'1897|paint|jgc|采一滴墨/镇住纸角/拓下山石/揭开画卷|Catch the ink/Weigh a corner/Print the rocks/Reveal the scroll','1794|gear|gcj|固定齿轮/压紧棉层/接住棉絮/摇动轧棉机|Brace the gear/Pack the cotton/Catch the fluff/Turn the gin');
pair(15,'1992|go|gcj|落下黑子/压稳棋盘/接住白子/点亮棋院|Set black/Steady the board/Catch white/Light the hall','1892|gear|cjv|铺好踏板/跃上阶梯/接通电源/启动扶梯|Align the tread/Jump a step/Power the drive/Start the stairs');
pair(16,'1965|paint|cgj|展开宣纸/固定画轴/点染山峰/挂起山水图|Spread the paper/Pin the scroll/Dab a peak/Hang the landscape','1915|plans|gcj|标记原点/铺平曲面/拾取光点/映出曲线|Set the origin/Flatten the surface/Catch the light/Project a curve');
pair(17,'2010|train|cgv|铺好轨枕/定位道岔/点亮信号/发出列车|Lay the sleepers/Lock the switch/Light the signal/Dispatch the train','1926|phone|gcv|固定接点/压好线圈/接通电流/闭合回路|Hold a contact/Press the coil/Supply power/Close the circuit');
pair(18,'2018|train|gjv|守住道岔/点亮站灯/送电入轨/列车进站|Lock the switch/Light the platform/Power the rails/Arrive at the station','1858|gear|cgj|压缩气缸/固定飞轮/顶起活塞/转动引擎|Compress the cylinder/Pin the flywheel/Lift the piston/Run the engine');
pair(19,'1939|desk|jgc|沿水取样/定住书签/压平书页/装订手稿|Collect a sample/Hold the bookmark/Smooth the page/Bind the draft','1932|bridge|cjg|压实桥基/跃过钢弧/固定吊索/接通两岸|Pack the base/Jump the arch/Anchor the cable/Join the shores');
pair(20,'1881|desk|gcj|固定笔架/铺平文稿/点亮书灯/合起文集|Secure the pen/Flatten the draft/Light the desk/Bind the essays','1852|press|cgj|铺好书纸/固定字盘/拾起书签/翻开新书|Spread the paper/Pin the type/Pick a bookmark/Open the book');
pair(21,'1949|train|gjf|拨好道岔/拉响汽笛/对准车轮/发车|Set the switch/Sound the whistle/Align the wheel/Depart','1804|hall|cgc|铺开条文/固定书脊/压下封印/合上法典|Spread the text/Hold the spine/Stamp the seal/Close the code');
pair(22,'1966|desk|cgj|铺好稿纸/夹住书页/点亮窗灯/打开读本|Lay out paper/Pin a page/Light the window/Open the reader','1799|scope|gcg|固定镜架/展平星图/落下双印/记录星位|Fix the mount/Spread the chart/Set the marks/Log the stars');
pair(23,'1949|gate|gcj|定下路标/铺开路线/翻过山岗/打开行程册|Place a sign/Trace the path/Cross a ridge/Open the log','1749|orbit|jgf|登上观测台/固定星盘/对准轨道/演示星轨|Leap to the deck/Set the dial/Align the orbit/Trace the stars');
pair(24,'1103|gate|cgj|展开长卷/留住墨痕/挑起灯穗/题上词名|Unroll the scroll/Pin the ink/Lift the tassel/Add the title','1896|phone|gvf|架好天线/接通接收器/捕捉脉冲/收下电文|Set the aerial/Power the receiver/Catch a pulse/Read the signal');
pair(25,'1865|type|jcg|接住字块/排平字模/固定音标/印出字卡|Catch a block/Level the type/Pin a symbol/Print the cards','1881|keys|gjf|固定谱架/拾起音符/敲出旋律/收好采风簿|Brace the stand/Collect a note/Tap a melody/File the tunes');
pair(26,'1991|desk|gcg|夹住底稿/铺平校样/固定批注/合起校本|Clip the draft/Press the proof/Pin a note/Close the edition','1874|bells|jcf|牵动铃绳/铺开诗稿/敲响共鸣器/收下回声|Pull the cord/Spread the poem/Strike a chime/Catch the echo');
pair(27,'1981|desk|cgj|展平稿纸/留下书签/点亮书灯/合起文集|Spread the draft/Pin a bookmark/Light the lamp/Bind the works','1845|screen|gcv|固定底片/压稳暗盒/点亮光源/显出影像|Hold the film/Press the case/Light the source/Reveal an image');
pair(28,'2024|train|cgv|铺稳轨道/固定道岔/接通电网/启动地铁|Lay the track/Lock the switch/Power the grid/Run the metro','1802|orbit|gjf|标记第一颗星/捕捉第二颗星/对准轨迹/补全星图|Mark a star/Catch a second/Align the path/Complete the chart');
exhibits['0328-1868']={gate:2,model:'desk',steps:[['leap','沿水线取样','Sample the river'],['cast','定住笔记','Pin the notes'],['press','压平书稿','Press the pages'],['finish','收好文稿','File the draft']]};
pair(29,'1903|press|cgj|铺开纸张/锁紧字盘/拾取刊号/印出创刊号|Spread the sheet/Lock the type/Pick the number/Print the issue','1896|plans|gcj|定位起点/铺平图纸/接住光点/描出曲线|Mark the start/Spread the plan/Catch the dot/Draw a curve');
pair(30,'1979|scope|gcf|固定镜筒/稳住玻片/对准微针/记录观察|Hold the lens/Steady the slide/Align the needle/Log observations','1842|desk|cgc|展平记录/固定量杯/压下纸签/合上记录册|Spread the log/Fix the cup/Press the label/Close the notes');
pair(31,'1974|plans|gcj|定位图角/摊开蓝图/点亮图标/展出蓝图|Anchor a corner/Spread the plan/Light a symbol/Display the plans','1596|plans|cgg|展开坐标纸/标定横轴/标定纵轴/连接两点|Spread the grid/Mark X/Mark Y/Join the dots');

// Scenery for defense, puzzle, clone range and role play, respectively.
const sets=[
 'bronze orbit train geyser','press scope plane desk','plans rocket bells curtain','gate bridge orbit keys',
 'orbit gear rocket orbit','desk curtain screen paint','lotus orbit phone hall','canyon screen plane lotus',
 'gate scope orbit rocket','ship desk bridge orbit','plans orbit bronze curtain','lotus plans rocket screen',
 'rocket desk rocket train','ship gear plans train','train paint rocket hall','desk plans rocket rocket',
 'screen hall rocket orbit','hall train train orbit','screen desk ship scope','orbit bronze press curtain',
 'bridge desk ship pipes','bridge hall rocket film','ship keys orbit screen','gear gate hall scope',
 'rocket desk gate scope','lotus orbit gear keys','rocket train rocket curtain','gate press lighthouse orbit',
 'bronze train ship orbit','orbit gear ship paint','scope keys flame eiffel'
];
export const marchModels:Record<string,string>={};
for(const [id,e] of Object.entries(exhibits))marchModels[id]=e.model;
sets.forEach((line,i)=>line.split(' ').forEach((model,k)=>{
 const id='03'+String(i+1).padStart(2,'0')+'-'+['defense','match','skirmish','rpg'][k];
 marchModels[id]=model;
 if(k===2)exhibits[id]={gate:5,model,steps:[]};
 if(k===3)exhibits[id]={gate:6,model,steps:[]};
}));
