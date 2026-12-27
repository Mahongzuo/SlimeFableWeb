/** Static coverage audit. Never treat a registered URL as a completed playtest. */
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {archiveGuide} from '../src/level/archive-guide';
import {levels} from '../content/levels/registry';
import {modeById,progressId} from '../content/daily-modes';
import {novemberGuide} from '../src/level/november-guide';
import {octoberGuide} from '../content/october-guide';
import {springGuide} from '../src/level/april-guide';
import {guideFor,endingHelp} from '../content/gate-help';
import {completedGate} from '../src/game/home-rewards';
import {lessons,trails} from '../src/journey/lessons';

Object.defineProperty(globalThis,'location',{value:new URL('http://localhost/level.html')});
const {days}=JSON.parse(readFileSync('docs/level-catalog.json','utf8'));
const rows:string[]=['day,gate,id,playPath,saveId,kind,steps,repair,optional,extraEnding,registration'];
const seen=new Set<string>(),missing:string[]=[];
for(const day of Object.keys(days).sort()){
  for(const item of [...days[day].chapters,...days[day].dailyModes]){
    if(!item.playPath)continue;
    const id=item.id as string,route=new URL(item.playPath,'http://localhost/');
    assert.equal(route.pathname,'/level.html');assert.equal(route.searchParams.get('id'),id);
    assert.ok(!seen.has(item.playPath));seen.add(item.playPath);
    const record=progressId(id),mode=modeById(id),spec=levels[id];
    const guide=novemberGuide(id)??octoberGuide(id)??springGuide(id)??guideFor(id)??archiveGuide(id);
    const local=(mode?.kind==='shot'||mode?.kind==='trial')&&!!mode.goal&&
      readFileSync('src/level/mode-world.ts','utf8').includes('installGateHelp(s.id,{');
    const gate=completedGate(record);
    const ok=(mode||spec)&&gate>0&&((guide?.steps.length&&guide.repair?.trim())||local)&&(!item.saveId||item.saveId===record);
    if(!ok)missing.push(id);
    rows.push([day,gate,id,item.playPath,record,mode?.kind??spec?.template,guide?.steps.length??'mode-world',!!guide?.repair||local,!!guide?.optional,!!endingHelp(id),ok?'ok':'check'].join(','));
  }
}
for(const [key] of trails)assert.ok(lessons.some(v=>v.trail===key));
writeFileSync('qa/evidence/journey-feedback/coverage.csv',rows.join('\n')+'\n');
console.log({days:Object.keys(days).length,entries:seen.size,trails:trails.length,lessons:lessons.length,missing:missing.length,examples:missing.slice(0,16)});
assert.equal(missing.length,0);
