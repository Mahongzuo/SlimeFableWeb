import test from 'node:test';
import assert from 'node:assert/strict';
import {bosses,regionOf} from '../src/invasion/book';
import {ranks,stars,phaseOf,tuning,patternOf} from '../src/invasion/difficulty';

test('every resident and visitor has a danger rating, only optional visitors reach five stars',()=>{
  assert.deepEqual(Object.keys(ranks).sort(),[...bosses].sort());
  const sample=['sun','mantis','io','pluto','nightstar'] as const;
  for(const [i,id] of sample.entries()){
    assert.equal(stars(id),'★'.repeat(i+1));
    if(!i)continue;
    const a=tuning(sample[i-1]),b=tuning(id);
    assert.ok(a.hp<b.hp&&a.damage<b.damage&&a.scout<b.scout&&a.recovery>b.recovery);
  }
  assert.ok(bosses.filter(id=>[2,3].includes(ranks[id])).length>bosses.length/2);
  for(const b of bosses)if(ranks[b]===5)assert.notEqual(b,regionOf(b));
});
test('elite chains and finishers are gated by phase',()=>{
  assert.equal(phaseOf('mantis',.55),'normal');
  assert.equal(phaseOf('nightstar',.7),'normal');
  assert.equal(phaseOf('nightstar',.4),'chain');
  assert.equal(phaseOf('nightstar',.399),'rage');
  assert.equal(patternOf('nightstar','chain',false).includes(6),false);
  assert.equal(patternOf('nightstar','rage',false).filter(k=>k===6).length,2);
});
