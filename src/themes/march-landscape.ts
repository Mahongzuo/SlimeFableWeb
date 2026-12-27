import {marchModels,exhibits} from '../../content/march-stages';

const scenes:Record<string,string>={};
for(const [id,model] of Object.entries(marchModels)){
 const gate=exhibits[id]?.gate??(id.endsWith('match')?4:3);
 scenes[id.slice(0,4)+gate]??=model;
}
export function marchSetting(day:string,gate:number){
 const model=scenes[day+gate];
 if(!model)return;
 const biome=['orbit','scope','rocket'].includes(model)?'stars':
 ['lotus','lighthouse','bridge','ship'].includes(model)?'river':
 ['plane','geyser','camp','canyon'].includes(model)?'ridge':
 ['gate','train','eiffel'].includes(model)?'town':
 ['bronze','film','curtain','keys','pipes','hall','bells'].includes(model)?'hall':
 ['go','paint'].includes(model)?'grove':'study';
 return ['spring-'+model,biome] as const;
}
