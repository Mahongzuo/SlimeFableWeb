import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedStreet,locals,guests,roster,visiting} from '../src/home/neighbors/roster.ts';
import {makeSkin} from '../src/home/neighbors/skin.ts';
import {tool} from '../src/home/neighbors/props.ts';
import {actorModel} from '../src/home/neighbors/motion.ts';
import {visitorStep} from '../src/home/people/walk.ts';
import {recall,remember} from '../src/home/neighbors/runtime.ts';

test('all island residents and visiting parties have distinct identities and bilingual activities',()=>{
  assert.equal(locals.length,24);assert.equal(new Set(roster.map(p=>p.id)).size,roster.length);
  assert.equal(new Set(locals.map(p=>p.style)).size,24);
  for(const p of roster){
    for(const pair of [p.name,p.action,p.line,p.again]){assert.ok(pair['zh-CN']);assert.doesNotMatch(pair.en,/[\u4e00-\u9fa5]/)}
    assert.notDeepEqual(p.home,p.away);
  }
  for(let i=0;i<6;i++)assert.equal(guests.filter(p=>p.group===i).length,2);
  const seen=new Set<number>();
  for(const hour of [1,7,13,19]){
    const groups=visiting('2026-12-26',hour);
    assert.equal(new Set(groups).size,hour===1||hour===19?2:3);
    groups.forEach(i=>seen.add(i));
  }
  assert.equal(seen.size,6);
});
test('no activity, visitor or fallback on the six gates plaza or starting approach',()=>{
  for(let x=-30;x<=31;x++)for(let z=-31;z<=33;z++)assert.equal(allowedStreet(x,z),false);
  for(const p of roster)for(const point of [p.home,p.away])assert.ok(allowedStreet(...point),p.id);
});
test('reunion uses the last result even after a higher score and does not change other records',()=>{
  const records={'park-kite-alt':814};assert.equal(recall(records,'kite'),0);
  remember(records,'kite',32);const best=records['neighbor-kite'];
  remember(records,'kite',11);assert.ok(records['neighbor-kite']>best);
  assert.equal(recall(JSON.parse(JSON.stringify(records)),'kite'),11);
  assert.equal(records['park-kite-alt'],814);
});
test('every outfit has a lower detail skinned twin with a working grip and finite surface',()=>{
  for(const p of roster){
    const sizes=[];
    for(const fine of [true,false]){
      const {mesh,bones}=makeSkin(p,fine,2),item=tool(p,fine);
      const g=mesh.geometry;assert.equal(bones.length,19);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.equal(g.attributes.skinWeight.count,g.attributes.position.count);
      assert.ok(item.geometry.attributes.position.count>0);
      sizes.push(g.attributes.position.count);
      item.geometry.dispose();mesh.skeleton.dispose();g.dispose();
    }
    assert.ok(sizes[1]<sizes[0]*.65);
  }
});
test('both rigs animate feet, hands and expressions with no invalid bone matrices',()=>{
  for(const fine of [true,false])for(const p of locals.filter(o=>o.id!=='paint')){
    const a=actorModel(p,fine,3);
    a.pose(.1,0,0,false,'work',0,0,false);
    const foot=a.bones[9].rotation.x;
    a.pose(.1,1.2,1.4,true,'join',.2,1.2,true);a.mesh.updateMatrixWorld(true);
    assert.notEqual(a.bones[9].rotation.x,foot);
    assert.ok(a.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
    a.dispose();
  }
});
test('residents refuse water, steep drops and blocked steps',()=>{
  const world={moveCapsule:(v,d)=>({position:v.map((n,i)=>n+d[i])}),support:()=>0,fluid:()=>null};
  assert.ok(visitorStep(world,[0,0,0],.12,0));
  assert.equal(visitorStep({...world,fluid:()=>.4},[0,0,0],.12,0),undefined);
  assert.equal(visitorStep({...world,support:()=>-.65},[0,0,0],.12,0),undefined);
  assert.equal(visitorStep({...world,moveCapsule:v=>({position:v})},[0,0,0],.12,0),undefined);
});
