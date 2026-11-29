import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {beginPractice,finishPractice,followPerson,journal,meetPerson,searchPeople,visitSchedule} from '../src/life/people';
import {entrants} from '../src/life/sports';
import {people} from '../content/people';

test('old saves can meet, earn, revisit, invite and retire a historical companion',()=>{
  const life=freshLife();assert.equal(life.people,undefined);
  assert.equal(followPerson(life,'einstein'),false);
  assert.ok(meetPerson(life,'einstein','2026-11-29',()=>.78));
  assert.equal(meetPerson(life,'einstein','2026-11-30'),false);
  assert.equal(life.earnedShells,3);assert.equal(life.coins,3);
  assert.ok(followPerson(life,'einstein'));
  const copy=JSON.parse(JSON.stringify(life));
  assert.equal(copy.people.known.einstein.element,4);
  for(const sport of ['football','basketball','tennis','badminton','swim'] as const)
    assert.equal(entrants(copy,sport).filter(a=>a.personId==='einstein').length,1);
  assert.ok(followPerson(copy));assert.ok(!entrants(copy,'basketball').some(a=>a.personId));
});
test('each practice result settles exactly once and stale sessions never reward a later bout',()=>{
  const life=freshLife();meetPerson(life,'einstein','2026-11-29');
  const old=beginPractice(life,'einstein'),seq=beginPractice(life,'einstein');
  assert.equal(finishPractice(life,'einstein',old,true),0);
  assert.equal(finishPractice(life,'li-qingzhao',seq,true),0);
  assert.equal(finishPractice(life,'einstein',seq,true),8);
  assert.equal(finishPractice(JSON.parse(JSON.stringify(life)),'einstein',seq,true),0);
  assert.equal(finishPractice(life,'einstein',beginPractice(life,'einstein'),false),0);
  assert.equal(life.coins,11);assert.equal(life.earnedShells,11);
});
test('visit roster uses four unique anchors per island, rotates away from yesterday and survives reload',()=>{
  const life=freshLife(),a=visitSchedule(life,'2026-11-29');
  assert.equal(a.length,12);assert.equal(new Set(a.map(v=>v.island+v.slot)).size,12);
  assert.deepEqual(visitSchedule(JSON.parse(JSON.stringify(life)),'2026-11-29'),a);
  const next=visitSchedule(life,'2026-11-30');assert.ok(next.every(p=>!a.some(prev=>prev.id===p.id)));
});
test('3,000 catalogue entries produce twelve visitor locations and at most twelve results per journal page',()=>{
  const life=freshLife(),book=journal(life);
  const roster=Array.from({length:3000},(_,i)=>({...people[i%people.length],id:'test-'+i}));
  assert.equal(visitSchedule(life,'2026-11-29',roster).length,12);
  for(const p of roster)book.known[p.id]={element:0,date:book.date};
  const page=searchPeople(book,'',123,roster);
  assert.equal(page.pages,250);assert.equal(page.rows.length,12);assert.equal(page.rows[0].id,'test-1476');
  assert.ok(searchPeople(book,'亚特兰蒂斯',0,roster).rows.every(p=>p.island==='atlantis'));
});
