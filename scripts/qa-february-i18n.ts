import '../src/i18n/phrases';
import {setLocale,tx} from '../src/i18n/locale';
import {guideFor} from '../content/gate-help';
import {dailyModes} from '../content/daily-modes';
import {levels} from '../content/levels/registry';
import {defenseMaps} from '../src/templates/january-defense';
import {januaryMatches} from '../src/templates/january-match';
setLocale('en');
const missing=new Set<string>();
for(const item of [...dailyModes,...Object.values(levels)]){
 if(!item.id.startsWith('02'))continue;
 const g=guideFor(item.id)!;
 const words=[...('souvenir' in item?[item.souvenir]:[]),item.title,g.title,...g.steps,g.repair,g.optional];
 if('goal' in item){
   words.push(item.goal,item.layout,item.choice,item.memory,item.fact,item.souvenir);
   if(item.kind==='defense'){
     const m=defenseMaps[item.day];
     words.push(m.water,m.wind,m.finale,m.help,m.clean,...m.sectors);
   }
   if(item.kind==='match'){
     const m=januaryMatches[item.day];
     words.push(m.zone,...m.stages,m.rules,...m.labels);
   }
 }
 for(const word of words)if(word&&/[一-龥]/.test(tx(word)))missing.add(word);
}
if(missing.size)throw Error([...missing].join('\n'));
console.log('February HUD, mode previews and help translations passed');
