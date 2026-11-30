import test from 'node:test';
import assert from 'node:assert/strict';
import {elementClip} from '../src/audio/element-audio';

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
