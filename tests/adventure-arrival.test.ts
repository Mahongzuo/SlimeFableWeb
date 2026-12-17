import test from 'node:test';
import assert from 'node:assert/strict';
import {active,advance,complete,cursor,lesson,track} from '../src/journey/lessons';
import {choose,mark,mergeJourney,readJourney} from '../src/journey/state';

test('arrival recognises real actions in any order and leaves the existing letter route intact',()=>{
  const j=readJourney(),q=lesson('arrival')!;
  track(j,q.id);
  assert.deepEqual(q.steps.map(([id])=>id),['move','look','jump','switch','spell']);
  assert.deepEqual(q.next,['welcome','sow','yard']);
  advance(j,'jump');advance(j,'switch');advance(j,'move');
  assert.equal(cursor(j,q),1);
  advance(j,'look');
  assert.equal(cursor(j,q),4);
  assert.ok(advance(j,'spell').finished);
  assert.ok(!advance(j,'spell').finished);
  for(const [id,step] of [['welcome','shard'],['sow','plant'],['yard','expand']]){
    const copy=readJourney(j);track(copy,id);
    const next=active(copy)!;
    assert.equal(next.steps[cursor(copy,next)][0],step);
  }
  track(j,'arrival',true);
  assert.equal(cursor(j,q),0);
  for(const [id] of q.steps)assert.ok(!advance(j,id).first);
  assert.equal(cursor(j,q),5);
});
test('learning the cursor is independent of older saves, folds and the choice to turn off tips',()=>{
  const j=readJourney();
  track(j,'welcome');
  for(const id of ['move','look','shard'])advance(j,id);
  choose(j,'learn/fold','1');choose(j,'hide','1');
  const other=readJourney(j);
  assert.equal(mark(other,'learn/cursor'),true);
  const merged=mergeJourney(other,j);
  assert.equal(mark(merged,'learn/cursor'),false);
  assert.equal(merged.choices.hide.value,'1');
  assert.equal(merged.choices['learn/fold'].value,'1');
  assert.equal(active(merged)?.id,'welcome');
  assert.equal(cursor(merged,active(merged)!),3);
  assert.ok(!complete(merged,lesson('arrival')!));
});
