import test from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {beginPractice,finishPractice,followPerson,journal,meetPerson,searchPeople,visitSchedule,visitorQuota} from '../src/life/people';
import {entrants} from '../src/life/sports';
import {people} from '../content/people';
import {islandSlots} from '../src/home/people/locations';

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
test('visit roster spreads the daily cap across unique places, drops people after they are met and survives reload',()=>{
  const life=freshLife(),a=visitSchedule(life,'2026-11-29');
  const expected=['cangque','atlantis','four-harbors'].reduce((sum,island)=>sum+visitorQuota(people.filter(p=>p.island===island).length,islandSlots[island as 'cangque'].length),0);
  assert.equal(a.length,expected);assert.equal(new Set(a.map(v=>v.island+':'+v.slot)).size,a.length);
  assert.ok(a.every(v=>v.slot>=0&&v.slot<islandSlots[v.island].length));
  assert.deepEqual(visitSchedule(JSON.parse(JSON.stringify(life)),'2026-11-29'),a);
  for(const visit of a)meetPerson(life,visit.id,'2026-11-29');
  const next=visitSchedule(life,'2026-11-30');
  assert.equal(next.length,expected);
  assert.ok(next.every(p=>!a.some(prev=>prev.id===p.id)));
});
test('meeting each drawn visitor introduces a full island roster within twenty dates',()=>{
  const life=freshLife(),book=journal(life);
  const roster=['cangque','atlantis','four-harbors'].flatMap(island=>Array.from({length:334},(_,i)=>({id:island+'-'+i,island:island as 'cangque'})));
  const seen=new Set<string>();
  for(let day=1;day<=20;day++){
    const date='2027-03-'+String(day).padStart(2,'0');
    for(const visit of visitSchedule(life,date,roster)){
      assert.equal(seen.has(visit.id),false);
      seen.add(visit.id);book.known[visit.id]={element:0,date};
    }
  }
  assert.equal(seen.size,roster.length);
});
test('people stay drawable until the conversation and then leave the pool',()=>{
  const life=freshLife(),book=journal(life);
  const roster=Array.from({length:8},(_,i)=>({id:'draw-'+i,island:'cangque' as const}));
  const quota=visitorQuota(roster.length,islandSlots.cangque.length);
  const first=visitSchedule(life,'2027-04-01',roster);
  assert.equal(first.length,quota);
  assert.equal(new Set(first.map(v=>v.id)).size,quota);
  for(const visit of first)book.known[visit.id]={element:0,date:'2027-04-01'};
  const second=visitSchedule(life,'2027-04-02',roster);
  assert.equal(second.length,quota);
  assert.ok(second.every(v=>!first.some(p=>p.id===v.id)));
  for(const visit of second.slice(0,-1))book.known[visit.id]={element:0,date:'2027-04-02'};
  const last=visitSchedule(life,'2027-04-03',roster);
  assert.deepEqual(last.map(v=>v.id),[second[second.length-1].id]);
});
test('3,000 catalogue entries stay within the daily place cap and at most twelve results per journal page',()=>{
  const life=freshLife(),book=journal(life);
  const roster=Array.from({length:3000},(_,i)=>({...people[i%people.length],id:'test-'+i}));
  const counts={cangque:0,atlantis:0,'four-harbors':0};
  for(const person of roster)counts[person.island]++;
  const expected=(Object.keys(counts) as (keyof typeof counts)[]).reduce((sum,island)=>sum+visitorQuota(counts[island],islandSlots[island].length),0);
  assert.equal(visitSchedule(life,'2026-11-29',roster).length,expected);
  for(const p of roster)book.known[p.id]={element:0,date:book.date};
  const page=searchPeople(book,'',123,roster);
  assert.equal(page.pages,250);assert.equal(page.rows.length,12);assert.equal(page.rows[0].id,'test-1476');
  assert.ok(searchPeople(book,'亚特兰蒂斯',0,roster).rows.every(p=>p.island==='atlantis'));
});
