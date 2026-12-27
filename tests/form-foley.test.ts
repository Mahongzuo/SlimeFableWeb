import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formClip} from '../src/audio/element-audio';
import {FormMotionState} from '../src/home/forms/locomotion';
import clips from '../src/audio/performers.json';

test('form footsteps use the animation clock and trigger once per contact',()=>{
  const motion=new FormMotionState(),hits=[];
  for(let i=0;i<60;i++){
    motion.update(1/60,6.14);
    if(motion.contact)hits.push(motion.contact);
  }
  assert.deepEqual(hits,[-1,1,-1,1,-1]);
  const body={grounded:false,verticalVelocity:5,jumps:1,morphing:false};
  motion.update(.02,3,undefined,body);
  assert.equal(motion.contact,'jump');
  motion.update(.17,3,undefined,body);
  assert.equal(motion.contact,undefined);
  motion.update(.02,3,undefined,{...body,grounded:true,verticalVelocity:0});
  assert.equal(motion.contact,'land');
  motion.update(.02,0);
  assert.equal(motion.contact,undefined);
});
test('individual shoes and landings have separate snow takes',()=>{
  const takes=new Set();
  for(const form of ['phoebe','guardian','florolo'] as const){
    for(const snowy of [true,false]){
      for(let index=0;index<3;index++)takes.add(formClip({form,type:'step',index,snowy})!.clip.offset);
      takes.add(formClip({form,type:'land',snowy})!.clip.offset);
    }
    takes.add(formClip({form,type:'jump'})!.clip.offset);
  }
  assert.equal(takes.size,27);
});
test('Florolo baton, chords, harp, call and response and orchestral finale are distinct',()=>{
  const cues=['slash1','slash2','slash3','heavy','skill','technique','ultimate'];
  const offsets=new Set(cues.flatMap(name=>['move','scoreBeat'].map(type=>formClip({form:'florolo',type,name})!.clip.offset)));
  assert.equal(offsets.size,14);
  let end=0;
  for(const [t,d] of Object.values(clips)){assert.ok(t-end>.06&&d>.1);end=t+d;}
});
