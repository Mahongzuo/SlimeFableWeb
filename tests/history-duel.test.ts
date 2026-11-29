import test from 'node:test';
import assert from 'node:assert/strict';
import {SkillRuntime,SKILL_KITS,type SkillSlot} from '../src/slime/skills';
import {nextDuelSkill,cutConnects} from '../src/home/people/duel-rules';

test('six historical duelists cycle all three shared skills, observe sight, range, energy and cooldown',()=>{
  for(let el=0;el<6;el++){
    const runtime=new SkillRuntime();
    assert.equal(nextDuelSkill(runtime,el,1,false,0),null);
    assert.equal(nextDuelSkill(runtime,el,100,true,0),null);
    for(const [i,s] of (['E','R','Q'] as SkillSlot[]).entries()){
      assert.equal(nextDuelSkill(runtime,el,.8,true,i),s);
      assert.equal(runtime.cast(el,s),SKILL_KITS[el][s]);
    }
    assert.equal(nextDuelSkill(runtime,el,.8,true,0),null);
    runtime.step(7.5);
    assert.equal(runtime.canCast(el,'Q').ok,false);
    assert.equal(nextDuelSkill(runtime,el,.8,true,0),'E');
  }
});
test('a telegraphed cut checks the struck segment with a finite width and height',()=>{
  assert.ok(cutConnects([0,0,0],[0,0,8],[.5,.2,3]));
  assert.equal(cutConnects([0,0,0],[0,0,8],[2,0,3]),false);
  assert.equal(cutConnects([0,0,0],[0,0,8],[0,0,10]),false);
  assert.equal(cutConnects([0,0,0],[0,0,8],[0,2.8,4]),false);
});
