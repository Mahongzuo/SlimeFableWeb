// Virtual paper theatres and training actions. Historical records stay in their original registries.
import {atlasLevels} from './atlas';
import {abilityLevels} from './ability';
import {septemberSkirmishSpecs} from '../src/templates/september-skirmish';
import {L,tx} from '../src/i18n/locale';

// One row per date, left to right in harbour gate order.
export const septemberModels=[
 ['sub','keys','train','desk','satellite','saturn'],
 ['solar','desk','screen','bells','bells','screen'],
 ['lunar','museum','plane','ship','dish','mars'],
 ['canyon','solar','curtain','rocket','bridge','screen'],
 ['race','paint','rocket','lighthouse','satellite','disc'],
 ['race','lunar','flame','satellite','rocket','ship'],
 ['barn','race','satellite','dish','camp','screen'],
 ['race','paint','ship','gate','flame','museum'],
 ['race','lunar','desk','satellite','moon','desk'],
 ['paint','race','desk','train','rocket','gear'],
 ['lunar','desk','rocket','meter','ship','mars'],
 ['race','solar','satellite','satellite','satellite','canyon'],
 ['keys','lunar','flame','pylon','dish','blocks'],
 ['lunar','desk','rocket','screen','moon','meter'],
 ['lily','solar','satellite','station','rocket','saturn'],
 ['race','lunar','windmill','flower','train','ship'],
 ['solar','desk','atoms','capsule','barn','lens'],
 ['solar','solar','dome','plane','bridge','gear'],
 ['desk','lunar','satellite','satellite','plane','camp'],
 ['race','lunar','rocket','rocket','satellite','curtain'],
 ['solar','lunar','satellite','train','bells','burrow'],
 ['flame','race','windmill','cycle','satellite','desk'],
 ['paint','race','flame','barn','train','neptune'],
 ['lunar','race','hall','rocket','bridge','mars'],
 ['solar','solar','plane','dish','rocket','cable'],
 ['race','lunar','plane','pylon','bridge','meteor'],
 ['paint','race','satellite','atoms','satellite','train'],
 ['capsule','desk','train','gate','train','lens'],
 ['pen','paint','satellite','dome','pylon','atoms'],
 ['curtain','race','satellite','hall','field','pipes']
] as const;
export type Model=typeof septemberModels[number][number];
export function septemberModel(day:string,gate:number){return septemberModels[Number(day.slice(2,4))-1][gate-1];}
const first=new Set(atlasLevels.filter(l=>l.id.startsWith('09')).map(l=>l.id));
const second=new Map(abilityLevels.filter(l=>l.id.startsWith('09')).map(l=>[l.id,l]));
export const verbs={
 B:L('弹跳','Jump'),C:L('压印','Press'),G:L('投分身','Cast'),X:L('收回','Recall'),
 T:L('对准','Align'),F:L('盖章','Stamp'),S:L('滑行','Glide'),J:L('反击','Strike'),
 E:L('通电','Power'),H:L('防守','Guard'),P:L('接力','Relay')
};
export type Action=keyof typeof verbs;
export const keys:Record<Action,string>={B:'Space',C:'KeyC',G:'KeyG',X:'KeyX',T:'KeyF',F:'KeyF',S:'ShiftLeft',J:'KeyJ',E:'Digit4',H:'KeyC',P:'KeyG'};
export const timed=(a:Action)=>a==='T'||a==='J'||a==='P';
export const label=(a:Action)=>tx(verbs[a])+' '+(a==='B'?tx(L('空格','Space')):a==='S'?'Shift':keys[a].slice(-1));
const purpose:Partial<Record<Model,ReturnType<typeof L>>>={
 sub:L('记录海底回声','Record the echo'),solar:L('捕捉日影','Trace the sun'),lunar:L('描出月影','Trace the moon'),
 canyon:L('标出山脊','Survey the ridge'),race:L('冲过终点线','Cross the line'),barn:L('装满谷仓','Fill the barn'),
 paint:L('印出画稿','Print the artwork'),keys:L('奏响和弦','Play a chord'),lily:L('展开睡莲','Open the lily'),
 desk:L('装订手稿','Bind the pages'),flame:L('点亮场灯','Light the arena'),capsule:L('迎接返回舱','Land the capsule'),
 pen:L('画出墨线','Draw a line'),curtain:L('揭开幕布','Raise the curtain'),museum:L('打开展厅','Open the gallery')
};
const drills={tide:'SCB',combo:'BCT',climb:'BSB',circuit:'CEB',relay:'GSX',duet:'GGX'};
export function septemberRoute(id:string){
 if(!/^09(0[1-9]|[12]\d|30)-/.test(id))return;
 const day=id.slice(0,4),d=+day.slice(2),b=second.get(id);
 const gate=first.has(id)?1:b?2:id===day+'-skirmish'?5:id===day+'-rpg'?6:0;
 if(!gate)return;
 const model=septemberModel(day,gate),relay=septemberSkirmishSpecs[day];
 const track=gate===5?({pin:'GGXP',high:'BGXP',cross:'SGXP'}[relay.bonus]??'GGXP'):
   gate===6?['HJBSJ','BJHCJ','SJHBJ'][d%3]:
   b?drills[b.mode]:model==='race'?['SBT','BST','SCS'][d%3]:
   model==='solar'||model==='lunar'?['CTB','BCT','GXT'][d%3]:
   ({sub:'CGX',keys:'BTC',lily:'CGBX',capsule:'BSC',paint:'SCB',pen:'SCT',desk:'CBT',barn:'BSG',curtain:'GXB'} as Partial<Record<Model,string>>)[model]??'BCT';
 return {id,gate,day,d,model,steps:[...(track+'F')] as Action[],purpose:purpose[model],relay};
}
export type Route=NonNullable<ReturnType<typeof septemberRoute>>;
export function septemberInfo(route:Route){
 const names:Record<Action,string>={B:'弹跳',C:'摊开',S:'滑行',G:'分身',X:'回收',P:'分身',J:'反击',H:'摊开',T:'对准',E:'雷属性',F:'盖章'};
 return {mechanic:'秋日手帐 · '+(route.purpose?.['zh-CN']??'展台接力'),playerGoal:route.steps.map(a=>names[a]).join(' → '),
 requiredAbilities:['移动',...new Set(route.steps.filter(a=>a!=='T'&&a!=='F').map(a=>names[a]))],optionalAbilities:['收集两枚星签'],abilityReview:'机关校验',elements:route.steps.includes('E')?['雷']:undefined};
}
