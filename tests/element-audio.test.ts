import test from 'node:test';
import assert from 'node:assert/strict';
import {elementClip,formClip} from '../src/audio/element-audio';
import regions from '../src/audio/element-clips.json';

test('twenty elemental combo stages and eighteen skills each route to a distinct clip',()=>{
  const regions=new Set<string>();
  for(let element=0;element<6;element++){
    for(let step=0;step<4;step++){
      const clip=elementClip({element,weight:'cast',source:{kind:'basic',batch:1,step}});
      if(element===5){assert.equal(clip,undefined);continue;}
      assert.ok(clip&&clip.duration>.10);
      regions.add(clip.path+'@'+clip.offset);
    }
    for(const slot of ['E','R','Q'] as const){
      const clip=elementClip({element,weight:'cast',source:{kind:'skill',batch:2,slot}});
      assert.equal(clip?.name,slot);regions.add(clip!.path+'@'+clip!.offset);
    }
  }
  assert.equal(regions.size,38);
});

test('elemental contact, heavy impact and reaction have their own short tails',()=>{
  for(let element=0;element<5;element++){
    const hits=(['contact','heavy','reaction'] as const).map(weight=>elementClip({element,weight}));
    assert.ok(hits.every(h=>h&&h.duration<.45));
    assert.equal(new Set(hits.map(h=>h?.offset)).size,3);
  }
});

test('all physical basic contacts bypass the banks, including the finisher and counter',()=>{
  for(const weight of ['cast','contact','heavy','reaction','block','break','execute'] as const){
    for(let step=0;step<4;step++){
      assert.equal(elementClip({element:5,weight,source:{kind:'basic',step,batch:5}}),undefined);
    }
    assert.equal(elementClip({element:5,weight,source:{kind:'basic',step:3,batch:5,technique:'counter'}}),undefined);
  }
  assert.equal(elementClip({element:5,weight:'heavy',source:{kind:'skill',slot:'R',batch:6}})?.name,'heavy');
});

test('multi-stage magic has independent cues and each tide stack gets its own pitch',()=>{
  for(let element=0;element<6;element++){
    assert.equal(elementClip({element,weight:'cast',magic:'channel'})?.name,'channel');
  }
  for(const element of [2,4,5]){
    const start=elementClip({element,weight:'cast',source:{kind:'skill',slot:'Q',batch:7}});
    const end=elementClip({element,weight:'cast',magic:'release'});
    assert.ok(start&&end&&start.offset!==end.offset);
  }
  const tideClips=(['open',1,2,3,4,'burst'] as const).map(tide=>elementClip({element:0,weight:'contact',tide}));
  assert.ok(tideClips.every(c=>c?.path==='elements/water.ogg'));
  assert.equal(new Set(tideClips.map(c=>c?.offset)).size,6);
});

test('form cues retain note progression, distinguish the sword and bell, and leave warnings alone',()=>{
  const notes=[0,1,2,3].map(index=>formClip({form:'florolo',type:'scoreBeat',index})!.rate);
  assert.ok(notes.every((n,i)=>!i||n>notes[i-1]));
  assert.equal(formClip({form:'phoebe',name:'slash4',type:'move'})?.clip.name,'slash4');
  assert.equal(formClip({form:'guardian',name:'slash4',type:'bellRelease'})?.clip.name,'icicle');
  assert.equal(formClip({form:'guardian',type:'warning'}),undefined);
  assert.equal(formClip({form:'phoebe',type:'enemyCharge'}),undefined);
  assert.equal(formClip({form:'florolo',type:'move',name:'dodge'}),undefined);
  const chords=[0,1,2,3].map(voices=>formClip({form:'florolo',type:'scoreBeat',name:'heavy',voices})?.clip.name);
  assert.deepEqual(chords,['note','chord1','chord2','chord3']);
});

test('all packed regions have separate playback margins',()=>{
  for(const bank of Object.values(regions)){
    let end=-1;
    for(const [start,duration] of Object.values(bank)){
      assert.ok(start>=end+.06&&duration>.1&&duration<=2);
      end=start+duration;
    }
  }
});
