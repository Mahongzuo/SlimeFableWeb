import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SkillRuntime} from '../src/slime/skills';
import {trials} from '../src/journey/first';
import {readJourney} from '../src/journey/state';
import {equippedArt,jumpState} from '../src/ui/ink-feedback';
import {keycap} from '../src/ui/action-art';
import {UmbrellaLogic,UMBRELLA} from '../src/slime/umbrella';

test('first home chain starts both timers, independent of order or element switch',()=>{
 for(const order of [['E','R'],['R','E']] as const){
  const j=readJourney(),r=new SkillRuntime();
  r.firstCast=trials(()=>j,()=>true,()=>{},()=>{});
  const [a,b]=order;
  const skill=r.cast(1,a)!;
  r.step(.06);
  const second=r.cast(1,b)!;
  assert.equal(r.getCooldown(1,a),skill.cooldown-.06);
  assert.equal(r.getCooldown(1,b),second.cooldown);
  assert.ok(r.cast(0,b));
  assert.equal(r.cast(1,b),null);
  assert.equal(r.cast(1,a),null);
 }
});
test('mouse attack lights left and dodge lights right',()=>{
 assert.match(keycap('LMB'),/data-binding="LMB".*transform="" d="M3 9/);
 assert.match(keycap('RMB'),/data-binding="RMB".*translate\(16 0\) scale\(-1 1\)/);
});
test('borrowed moves and umbrella states use their owner and actual threshold',()=>{
 assert.equal(equippedArt('phoebe','R','妮儿 · 落钟印'),'bell');
 const u=new UmbrellaLogic();
 assert.equal(jumpState(u,true).phase,'jump');
 u.holdTime=UMBRELLA.holdChargeSeconds;u.updraft=true;
 assert.equal(jumpState(u,true).phase,'wind');
 assert.equal(jumpState(u,true).charge,u.holdTime/UMBRELLA.holdOpenSeconds);
 u.lifting=u.open=true;
 assert.equal(jumpState(u,true).phase,'lift');
 u.lifting=u.updraft=false;
 assert.equal(jumpState(u,false).phase,'glide');
});

import {sealIndex} from '../src/ui/vital';
import {ELEMENT_ORDER} from '../src/slime/elements';
test('life badges follow the active member, independent of borrowed moves',()=>{
 assert.deepEqual(ELEMENT_ORDER.map(el=>sealIndex(el)),[0,1,2,3,4,5]);
 for(const el of ELEMENT_ORDER)
  assert.deepEqual(['phoebe','guardian','florolo'].map(form=>sealIndex(el,form)),[6,7,8]);
});
