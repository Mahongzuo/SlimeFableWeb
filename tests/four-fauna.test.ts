import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { PortraitPool, hasPortrait } from '../src/art/living/catalog';
import { ecologyById, ecologyCatalog } from '../src/home/ecology/catalog';
import { FourBehavior } from '../src/home/ecology/four-behavior';

const home={x:0,y:0,z:0};
const residents=ecologyCatalog.filter(s=>s.zone==='four'||s.zone==='tide');
const pool=new PortraitPool();
test('Four Harbors retains guide-sized silhouettes and a cheaper distant mesh for every station',()=>{
  assert.equal(residents.length,29);
  for(const s of residents){
    assert.ok(hasPortrait(s.id),s.id);
    const counts=[false,true].map(far=>{
      const model=pool.acquire(s,far,0);
      const size=new T.Box3().setFromObject(model.root).getSize(new T.Vector3());
      assert.ok(Math.abs(Math.max(size.x,size.y,size.z)-s.length)<.002,s.id);
      let triangles=0;
      model.root.traverseVisible(part=>{
        if(part instanceof T.Mesh)triangles+=part.geometry.index.count/3;
      });
      model.dispose();
      return triangles;
    });
    assert.ok(counts[1]<counts[0],s.id);
  }
});

test('stance cancels forward displacement, swing lifts only alternating feet and the pooled twin stays still',()=>{
  for(const s of residents.filter(s=>s.motion==='land')){
    const m=new FourBehavior(s,home,.5),a=pool.acquire(s,false,0),b=pool.acquire(s,false,0);
    const feet=(obj:T.Group)=>obj.children[0].children.filter(o=>o.name==='four-foot') as T.Mesh[];
    const limbs=feet(a.root);
    assert.equal(limbs.length,s.id==='ostrich'?2:4);
    const vertex=new T.Vector3();
    const sole=(foot:T.Mesh)=>{
      const p=foot.geometry.attributes.position;
      let lowest=0;
      for(let i=1;i<p.count;i++)if(p.getY(i)<p.getY(lowest))lowest=i;
      foot.getVertexPosition(lowest,vertex);
      return foot.localToWorld(vertex).clone();
    };
    m.walk=1;
    const lift=new Set<number>();
    for(let i=0;i<140;i++){
      a.root.position.z=m.travel=i*.013*s.length;
      a.update(.016,i/60,true,m);
      const air=limbs.filter((l,j)=>{
        if(l.morphTargetInfluences![1]>.02){lift.add(j);return true;}
        return false;
      });
      assert.ok(air.length<limbs.length,s.id);
      if(i===0){
        const p=sole(limbs[0]);
        m.travel=a.root.position.z=.004;
        a.update(.016,.016,true,m);
        assert.ok(Math.abs(sole(limbs[0]).z-p.z)<.00001,s.id);
      }
    }
    assert.equal(lift.size,limbs.length,s.id);
    assert.ok(feet(b.root).every(l=>l.morphTargetInfluences!.every(v=>v===0)));
    for(let i=0;i<50;i++)m.moved(0,0,.025);
    a.update(.025,6,false,m);
    for(const foot of limbs)assert.ok(Math.abs(sole(foot).y)<.006,s.id);
    a.dispose();b.dispose();
  }
});

test('watch lasts through discovery, retreats away once and bounded goals recover after a blocked path',()=>{
  for(const id of ['gazelle','elephant','woolly-mammoth','lion','ostrich','shore-crab']){
    const s=ecologyById.get(id)!,m=new FourBehavior(s,home,2.4);
    const states=new Set();
    for(let i=0;i<450;i++){
      const goal=m.plan(home,0,i<85?[.63,0,0]:[11,0,0],i*.025,.025);
      m.moved(0,0,.025);
      states.add(m.state);
      if(i<26)assert.equal(m.state,'watch',id);
      if(m.state==='retreat')assert.ok(goal[0]<0,id);
      assert.ok(Math.hypot(goal[0],goal[2])<=5.38);
    }
    assert.ok(states.has('retreat')&&states.has('travel'),id);
    assert.ok(m.alert<.001&&m.walk===0);
  }
});

test('stationary benthic animals keep their anchor and the pigeon alternates gliding with wingbeats',()=>{
  for(const id of ['five-arm-starfish','brittle-star','long-spined-urchin','pigeon']){
    const m=new FourBehavior(ecologyById.get(id)!,home,.4);
    const states=new Set();
    for(let i=0;i<1400;i++){
      const goal=m.plan(home,0,[9,0,0],i*.04,.04);
      states.add(m.state);
      if(id!=='pigeon')assert.deepEqual(goal,[0,0,0]);
    }
    if(id==='pigeon')assert.ok(states.has('glide')&&states.has('travel'));
  }
});

test('muzzles, horns and tusks stay above a level meadow through feeding and recovery',()=>{
  for(const s of residents.filter(s=>s.motion==='land'))for(const far of [false,true]){
    const m=new FourBehavior(s,home,0),a=pool.acquire(s,far,0);
    for(let i=0;i<38;i++){
      m.feed=Math.min(1,i/9,(37-i)/9);
      a.update(.19,i*.19,false,m);
      a.root.updateMatrixWorld(true);
      const torso=a.root.children[0].children[0];
      const low=new T.Box3().setFromObject(torso,true).min.y;
      assert.ok(low>=0,s.id+' '+low);
    }
    a.dispose();
  }
});

test('a long walk preserves the same planted feet across detail changes',()=>{
  for(const s of residents.filter(s=>s.motion==='land')){
    const m=new FourBehavior(s,home,0);
    m.travel=37.75;m.turning=3.75;m.walk=1;
    const poses=[false,true].map(far=>{
      const a=pool.acquire(s,far,0);
      a.update(.025,57,true,m);
      const feet=a.root.children[0].children.filter(o=>o.name==='four-foot') as T.Mesh[];
      const pose=feet.map(f=>f.morphTargetInfluences!.slice());
      a.dispose();
      return pose;
    });
    assert.deepEqual(poses[0],poses[1],s.id);
  }
});
