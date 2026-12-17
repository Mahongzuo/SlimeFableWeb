import test from 'node:test';
import assert from 'node:assert/strict';
import {active,advance,complete,cursor,invites,later,lesson,lessons,suggest,track,trails} from '../src/journey/lessons';
import {choose,mergeJourney,readJourney} from '../src/journey/state';
import {freshSave,mergeSaveData} from '../src/game/save-codec';
import {today,deliver} from '../src/life/requests';
import {awardCare,claimStarter} from '../src/life/companion-care';
import {starterIds} from '../src/life/companion-catalog';

test('ten paths and six invitations have distinct bilingual lessons and reachable suggestions',()=>{
  assert.equal(trails.length,10);assert.equal(invites.length,6);
  assert.equal(new Set(lessons.map(q=>q.id)).size,lessons.length);
  for(const [id] of [...trails,...invites])assert.ok(lessons.some(q=>q.trail===id));
  for(const q of lessons){
    const j=readJourney();track(j,q.id);
    assert.ok(q.steps.length&&q.tip.every(Boolean)&&q.title.every(Boolean));
    for(const id of q.next)assert.ok(lesson(id),id);
    for(const [k,zh,en] of q.steps){
      assert.ok(zh&&en&&zh!==en);
      assert.ok(advance(j,k).first,k);
    }
    assert.ok(complete(j,q));assert.equal(cursor(j,q),q.steps.length);
    assert.ok(!suggest(j,q).includes(q));
  }
});
test('hidden and postponed objectives keep genuine out-of-order progress across reloads and map changes',()=>{
  const j=readJourney(),q=lesson('welcome')!;
  track(j,q.id);advance(j,'move');track(j,'boat');choose(j,'hide','1');
  advance(j,'shard');
  const b=readJourney(JSON.parse(JSON.stringify(j)));
  assert.ok(later(b,q));assert.equal(cursor(b,q),1);
  assert.equal(b.choices.hide.value,'1');assert.equal(active(b)?.id,'boat');
  track(b,q.id);assert.ok(later(b,lesson('boat')!));
  advance(b,'look');assert.equal(cursor(b,q),3);
  assert.ok(advance(b,'letter').finished);
  track(b,q.id,true);assert.equal(cursor(b,q),0);
  const before=[...b.marks];
  for(const [id] of q.steps)assert.equal(advance(b,id).first,false);
  assert.deepEqual(b.marks,before);assert.ok(complete(b,q));
});
test('newer choices win without losing milestones or reopening an invalid replay page',()=>{
  const a=readJourney(),b=readJourney();
  track(a,'fish');advance(a,'cast');track(b,'boat');advance(b,'helm');
  b.choices['learn/current'].at=a.choices['learn/current'].at+5;
  const c=mergeJourney(a,b);assert.equal(active(c)?.id,'boat');
  assert.equal(cursor(c,lesson('fish')!),1);assert.equal(cursor(c,lesson('boat')!),1);
  choose(c,'learn/repeat','boat');choose(c,'learn/page','9999');
  assert.equal(cursor(readJourney(c),lesson('boat')!),0);
});
test('request preview costs nothing and the same receipt cannot be claimed twice in another tab',()=>{
  const a=freshSave(),day='2026-12-17',r=today(a.life,day)[0];
  a.life.bag[r.item]=r.count+2;
  const b=structuredClone(a);
  assert.ok(deliver(b.life,day,r.id).ok);
  assert.equal(a.life.bag[r.item],r.count+2);
  const c=mergeSaveData(mergeSaveData(a,b),b);
  assert.equal(c.life.coins,b.life.coins);assert.equal(c.life.bag[r.item],2);
  assert.ok(!deliver(c.life,day,r.id).ok);
  assert.ok(!today(c.life,'2026-12-18').some(v=>v.done));
});
test('two tabs cannot duplicate a free companion or the daily outing',()=>{
  const a=freshSave();claimStarter(a.life,starterIds[0]);
  const b=structuredClone(a),pet=b.life.home!.ranch!.animals[0];
  assert.ok(awardCare(pet,'outings','2026-12-17'));
  const ranch=mergeSaveData(mergeSaveData(a,b),b).life.home!.ranch!;
  assert.equal(ranch.animals.length,1);assert.equal(ranch.animals[0].affection,75);
  assert.ok(!awardCare(ranch.animals[0],'outings','2026-12-17'));
});
