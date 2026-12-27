import '../src/i18n/phrases';
import {setLocale,tx} from '../src/i18n/locale';
import {guideFor,endingHelp} from '../content/gate-help';

import {dailyModes} from '../content/daily-modes';
import {levels} from '../content/levels/registry';
import {newyearChapters} from '../content/chronicle-newyear';
setLocale('en');
const missing=new Set<string>();
for(const m of [...dailyModes,...Object.values(levels)]){
 if(!m.id.startsWith('01'))continue;
 const g=guideFor(m.id);
 const words=[m.title,...g?.steps??[],g?.repair,g?.optional,endingHelp(m.id)];
 if('goal' in m)words.push(m.goal,m.choice,m.memory,m.layout);
 const n=newyearChapters[m.id];
 if(n)words.push(n.title,n.goal,n.last,...n.tasks.map(t=>t[0]));
 for(const w of words)if(w&&/[\u4e00-\u9fff]/.test(tx(w)))missing.add(w);
}
if(missing.size)throw Error([...missing].join('\n'));
console.log('January guide and goal translations passed');
