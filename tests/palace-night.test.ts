import {freshSave,mergeSaveData} from '../src/game/save-codec';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshLife} from '../src/life/state';
import {melody,Score,reward,progressKey} from '../src/home/islands/glass/score';

test('garden pier: ordered pressure puzzle, retry, explicit downbeat, persistent reward',()=>{
  const life=freshLife();let writes=0;
  const score=new Score(life,()=>writes++);
  score.turn(0);score.play(2);
  assert.equal(score.notes,0);assert.equal(score.step,0);
  score.accept();score.accept();
  score.turn(1);score.turn(0);score.turn(2);score.turn(2);
  assert.equal(score.step,1);
  score.turn(1);score.turn(1);
  assert.equal(score.step,2);
  const stage=new Score(life,()=>writes++);
  stage.play(2);stage.play(3);assert.equal(stage.notes,0);assert.ok(stage.missed);
  assert.equal(stage.conduct(),undefined);
  melody.forEach(n=>stage.play(n));
  assert.equal(stage.step,2);assert.equal(stage.conduct(),reward);
  assert.equal(stage.conduct(),undefined);
  const replay=new Score(life,()=>writes++);
  melody.forEach(n=>replay.play(n));
  assert.equal(replay.conduct(),0);
  assert.equal(life.coins,reward);assert.equal(writes,3);
});

test('merging palace milestones from another tab only credits the show once',()=>{
  const local=freshSave(),incoming=freshSave();
  local.life.records[progressKey]=1;
  incoming.life.records[progressKey]=3;
  const merged=mergeSaveData(mergeSaveData(local,incoming),incoming);
  assert.equal(merged.life.coins,local.life.coins+reward);
  assert.equal(merged.life.records[progressKey],3);
});
