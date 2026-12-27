// Fictional exhibit models, actions and routes. Facts and rewards stay in their original registries.
import {atlasLevels,editions} from './atlas';
import {abilityLevels,elementNames} from './ability';
import {L,tx} from '../src/i18n/locale';

// Left to right by gate. Each row is a specific date, independent of practice seeds.
export const juneModels=[
 ['compass','dress','dam','deer','train','tv'],
 ['race','desk','lander','bells','train','keys'],
 ['race','eclipse','plans','screen','pylon','orbit'],
 ['ship','race','balloon','type','lander','tennis'],
 ['eclipse','desk','plans','rocket','windmill','orbit'],
 ['race','eclipse','rice','gate','blocks','vase'],
 ['weight','paint','bridge','desk','plane','bell'],
 ['loom','race','forest','loom','boat','plans'],
 ['paint','eclipse','bridge','type','train','bridge'],
 ['canyon','desk','gate','museum','ship','boat'],
 ['race','paint','rocket','museum','keys','orbit'],
 ['paint','race','dam','go','vase','plane'],
 ['coil','desk','dam','bells','keys','orbit'],
 ['paint','desk','canyon','film','gear','blocks'],
 ['paint','eclipse','keys','forest','train','type'],
 ['rocket','dress','rocket','gate','train','motor'],
 ['forest','race','rocket','museum','film','keys'],
 ['eclipse','eclipse','train','loom','curtain','rocket'],
 ['gear','paint','screen','desk','bridge','paint'],
 ['eclipse','keys','dam','orbit','gear','desk'],
 ['eclipse','race','bells','museum','screen','rocket'],
 ['forest','desk','ship','compass','orbit','train'],
 ['race','desk','orbit','gate','film','type'],
 ['race','eclipse','curtain','blocks','sub','goal'],
 ['type','race','train','lander','rocket','goal'],
 ['eclipse','orbit','dam','gate','meter','museum'],
 ['race','eclipse','sub','tv','train','train'],
 ['pylon','eclipse','train','dam','lander','paint'],
 ['train','eclipse','train','type','orbit','train'],
 ['eclipse','race','bridge','blocks','train','goal']
] as const;
export type JuneModel=typeof juneModels[number][number];
export function juneModel(day:string,gate:number){return juneModels[Number(day.slice(2))-1][gate-1];}
export const verbs={
 C:L('摊开压印','Flatten'), G:L('投出分身','Cast clone'), X:L('收回分身','Recall'),
 J:L('敲击','Strike'), T:L('对准刻度','Align'), B:L('弹跳','Bounce'), F:L('完成','Finish'),
 S:L('滑步','Dash'), H:L('格挡','Block'), A:L('跃击','Jump hit'),
 '1':L('切换水属性','Water'),'2':L('切换风属性','Wind'),'3':L('切换火属性','Fire'),
 '4':L('切换雷属性','Volt'),'5':L('切换暗属性','Dark'),'6':L('切换物属性','Physical')
};
export type Action=keyof typeof verbs;
export const command=(a:Action)=>a==='B'||a==='A'?'Space':a==='H'?'C':a==='S'?'Shift':a==='T'?'F':a;
export const label=(a:Action)=>tx(verbs[a])+' '+tx(command(a)==='Space'?L('空格','Space'):command(a));
const first=Object.fromEntries(atlasLevels.filter(l=>l.id.startsWith('06')).map(l=>[l.id,l]));
const second=Object.fromEntries(abilityLevels.filter(l=>l.id.startsWith('06')).map(l=>[l.id,l]));
export function juneRoute(id:string,high=false){
 const day=id.slice(0,4);
 if(!/^06(0[1-9]|[12]\d|30)$/.test(day))return;
 const a=first[id],b=second[id];
 const gate=a?1:b?2:id===day+'-skirmish'?5:id===day+'-rpg'?6:0;
 if(!gate)return;
 const model=juneModel(day,gate);
 const d=Number(day.slice(2));
 let path:string;
 if(gate===1){
   const tracks:Partial<Record<JuneModel,string[]>>={
    race:['BSCT','SCBT','CBSB'],eclipse:['CTBT','BCT','GCTX'],paint:['CGXC','BCGC','GCBX'],
    compass:['GCTX'],weight:['CBCB'],rocket:['CBST'],gear:['GCTX'],train:['CSBT'],forest:['BGCX'],
    pylon:['GBTX'],type:['CTCT'],loom:['GCBX'],ship:['BSC'],canyon:['BCBT'],coil:['GCXT']
   };
   const options=tracks[model]??['CBT'];path=options[d%options.length];
 }else if(gate===2){
   const e=b.element+1;
   path={relay:'G'+e+'X',duet:'GGXC',circuit:String(e%6+1)+'B'+e+'C',combo:e+'JJT',climb:'BBS'+e,tide:'2S1CB'}[b.mode];
 }else if(gate===5)path=['GGXSGGX','GGBXGGX','GGXBGGX'][d%3];
 else path=(high?'A':'H')+'J'+(['goal','tennis','boat','motor','train','plane'].includes(model)?'S':
    ['orbit','rocket','keys','bell','tv'].includes(model)?'T':'G')+(high?'A':'H')+'J';
 const actions=(path+'F').split('') as Action[];
 return {gate,day,model,actions,finish:a?editions[a.kind].finale:b?b.mode==='tide'?'交付样本':'点亮展台':'',title:a?.title??b?.title};
}
export function juneInfo(id:string){
 const route=juneRoute(id);
 if(!route)return;
 const {actions,model,finish}=route;
 const required=[...new Set(actions.filter(a=>a!=='F').map(a=>+a?elementNames[+a-1]+'属性':verbs[a]['zh-CN']))];
 return {mechanic:model,playerGoal:actions.map(a=>a==='F'?finish:verbs[a]['zh-CN']).join(' → '),
 requiredAbilities:required,optionalAbilities:['拾取星标'],abilityReview:'机关校验'};
}
