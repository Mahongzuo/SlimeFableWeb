import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSave,migrateAndSanitizeSave,mergeSaveData} from '../src/game/save-codec';
import {projects,readJourney,mergeJourney,choose,mark} from '../src/journey/state';
import {discovery,build,commission,gate,finishEvent,night,selected} from '../src/journey/projects';
import {islandIds,islandGoals,atlasGoals,starGoals,select,goal} from '../src/journey/guide';
import {regions} from '../src/world-atlas/core/catalog';
import {atlasSave} from '../src/world-atlas/persistence/state';
import {planets} from '../src/star/catalog';
import {animals} from '../src/star/species';
import {specialties} from '../content/atlas-goods';
import {days} from '../content/registry';
import {gatesFor,gateTitle,gateSummary} from '../src/game/mode-gates';
import {record} from '../src/life/state';
import {cityKeys} from '../src/world-atlas/china/progress';
import {keys} from '../src/world-atlas/ninth/progress';
import {village} from '../src/star/settlement';
import {pads,reach,windTarget,bend} from '../src/journey/places';
import {portalSlots} from '../src/home/layout';
import {plazaCenter} from '../src/home/layout';

test('five islands, 40 atlas regions, 30 planets and all open daily gates have actionable goals',()=>{
  const s=freshSave();
  assert.deepEqual([islandIds.length,regions.length,planets.length],[5,40,30]);
  for(const id of islandIds){
    const g=islandGoals(s,id);assert.ok(g.length>=4);assert.ok(g.every(v=>v.text&&v.id&&v.clue));
  }
  for(const r of regions){
    const goods=specialties.filter(v=>r.id.endsWith('/'+v.region)).map(v=>({key:v.id,label:v.zh,ready:true}));
    const g=atlasGoals(s,r,goods);
    assert.ok(g.length>=4&&g.every(q=>q.text&&q.clue&&q.id),r.id);
    assert.ok(g[0].id==='story'||r.points.some(p=>p.key===g[0].id),r.id);
    assert.equal(select(g,goods[0].key).id,goods[0].key);
    assert.equal(select(g,'removed'),g[0]);
  }
  for(const p of planets){
    const a=animals.filter(v=>v.home===p.id);
    assert.equal(starGoals(s,p.id,a).length,3);
    for(const v of a)village(s.life,p.id).found[v.id]=1;
    assert.ok(starGoals(s,p.id,a).every(v=>v.done));
    assert.equal(starGoals(s,p.id,[...a,{id:'ore1',name:'test',item:{id:'sample'}}]).filter(v=>!v.done).length,1);
  }
  for(const d of Object.values(days))for(const g of gatesFor(d))if(g&&(g.type==='story'||g.challenge))assert.ok(gateTitle(g)&&gateSummary(g));
});
test('journey merge preserves builds, milestones and per-region preferences without paying twice',()=>{
  const a=freshSave(),b=freshSave();
  const j=readJourney({steps:3,levels:{porch:1},marks:['visit/home','visit/home','<img>']});
  const k=readJourney({steps:1,levels:{music:2,sky:999},marks:['visit/sun']});
  choose(j,'pin/home','wind');choose(k,'pin/sun','alien-sun-1');choose(k,'hide','1');
  a.journey=j;b.journey=k;
  const result=mergeSaveData(a,b);
  assert.deepEqual(result.journey,mergeJourney(k,j));
  assert.deepEqual(result.journey?.marks,['visit/home','visit/sun']);
  assert.equal(result.journey?.levels.sky,3);
  assert.equal(result.journey?.choices['pin/home'].value,'wind');
  assert.equal(result.journey?.choices['pin/sun'].value,'alien-sun-1');
  assert.deepEqual(migrateAndSanitizeSave(JSON.parse(JSON.stringify(result))).data.journey,result.journey);
  assert.equal(result.life.coins,a.life.coins);
  assert.equal(mark(j,'visit/home'),false);
  assert.equal(select([goal('a','a','a','sky',true),goal('b','b','b')]).id,'b');
});
test('legacy world progress supplies all six projects without consuming any items',()=>{
  const s=freshSave(),j=readJourney(),l=s.life;
  l.records['palace/nocturne']=3;l.records['whale/paid/kite']=1;
  const score={step:0,best:10,elapsed:0,completions:1};
  s.worldAtlas=atlasSave({cities:Object.fromEntries([...cityKeys,...keys].map(id=>[id,score]))});
  for(const a of animals){village(l,a.home!).found[a.id]=1;record(l,a.id)}
  village(l,'sun').found['ore']=1;
  for(const v of specialties.slice(0,30))record(l,v.id);
  const old=JSON.stringify(s);
  assert.ok(night(s));
  for(const p of projects){
    const data=discovery(s,j);
    assert.ok(commission(s,p,data),p);
    assert.ok(build(j,p,data));assert.ok(build(j,p,data));
    assert.ok(!build(j,p,data));assert.ok(finishEvent(s,j,p,data));assert.ok(!finishEvent(s,j,p,data));
    assert.ok(build(j,p,data));assert.equal(gate(j,p,data).build,false);
    choose(j,'show/'+p,data[p].at(-1)!.id);
    assert.equal(selected(j,data,p)?.id,data[p].at(-1)!.id);
  }
  assert.equal(JSON.stringify(s),old);
});
test('pavilion can start from chime alone, festival requires three then five sites',()=>{
  const s=freshSave(),j=readJourney({steps:4});
  assert.ok(build(j,'porch',discovery(s,j)));assert.equal(j.steps,5);
  assert.ok(!build(j,'porch',discovery(s,j)));
  assert.ok(!build(j,'fair',discovery(s,j)));
  j.levels.music=1;j.levels.park=1;
  assert.ok(build(j,'fair',discovery(s,j)));
  assert.ok(!build(j,'fair',discovery(s,j)));
});
test('public facilities stay outside the spawn plaza and portal approaches',()=>{
  for(const p of projects){
    const [x,,z]=pads[p];
    assert.ok(Math.hypot(x-plazaCenter[0],z-plazaCenter[2])>9,p);
    for(const gate of portalSlots){
      const dx=x-gate.position[0],dz=z-gate.position[2];
      const sideways=Math.abs(Math.cos(gate.yaw)*dx-Math.sin(gate.yaw)*dz);
      const depth=Math.sin(gate.yaw)*dx+Math.cos(gate.yaw)*dz;
      const clearance=Math.hypot(Math.max(0,sideways-1.6),Math.max(0,depth-3,-.6-depth));
      assert.ok(clearance>reach(p),p+' vs '+gate.slot+' distance '+clearance);
    }
  }
});

import {JourneyEvents} from '../src/journey/events';
import {rollover} from '../src/star/settlement';
test('journey reacts only to new results and keeps discoveries through daily rollover',()=>{
  const s=freshSave(),j=readJourney();
  const watch=new JourneyEvents(),old=discovery(s,j);
  watch.update('sun',old,old);
  const star=village(s.life,'sun');
  star.day='2026-12-11';star.taken=['sample'];
  star.found['alien-sun-0']=1;
  const found=discovery(s,j);
  watch.update('sun',old,found);
  assert.equal(watch.latest(found)?.site,'sky');
  assert.ok(found.park.some(a=>a.id==='alien-sun-0'));
  assert.ok(rollover(star,'2026-12-12'));
  assert.deepEqual(star.taken,[]);
  assert.deepEqual(discovery(s,j),found);
  watch.update('home',found,found);
  assert.equal(watch.latest(found),undefined);
  const day=readJourney(j);
  choose(day,'pin/home','site-sky');choose(day,'hide','1');
  const later=readJourney(day);
  choose(later,'pin/home','');choose(later,'hide','');
  const both=mergeJourney(later,day);
  assert.equal(both.choices['pin/home'].value,'');
  assert.equal(both.choices.hide.value,'');
});

test('a single city gives display choices without bypassing the three-source expansion',()=>{
  const s=freshSave(),j=readJourney();
  for(const item of specialties.slice(0,5))record(s.life,item.id);
  const out=discovery(s,j);
  assert.equal(out.market.length,5);
  assert.ok(build(j,'market',out));
  assert.equal(gate(j,'market',out).count,1);
  assert.ok(!build(j,'market',out));
});

test('kite steers around the raised flower bed before pointing to the chime',()=>{
  const spawn:[number,number,number]=[1.5,0,17];
  assert.equal(windTarget(0,spawn),bend);
  assert.equal(windTarget(0,[4.59,0,23.3]),pads.porch);
  assert.equal(windTarget(4,[3,0,22.83]),bend);
  assert.equal(windTarget(4,[3,0,25]),pads.porch);
  for(const [a,b] of [[spawn,bend],[bend,pads.porch]]){
    for(let i=0;i<=100;i++){
      const x=a[0]+(b[0]-a[0])*i/100,z=a[2]+(b[2]-a[2])*i/100;
      assert.ok(Math.abs(x-2.2)>1.35+.26||Math.abs(z-23.6)>.55+.26);
    }
  }
});
