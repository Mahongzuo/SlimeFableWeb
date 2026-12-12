import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {classicCourses} from '../src/world-atlas/core/classic';
import {regions} from '../src/world-atlas/core/catalog';
import {atlasSave,mergeAtlas,recordClassic} from '../src/world-atlas/persistence/state';
import {ClassicGame} from '../src/world-atlas/gameplay/classic-game';

function fixture(slug:string,height=(x:number,z:number)=>0) {
  const course=classicCourses.find(c=>c.slug===slug)!;
  const s={position:[0,0,0],grounded:true,swimming:false,spread:0,keys:new Set<string>(),
    velocity:[0,0,0],setMood(){},generation:1,latest:{generation:1,shots:[] as {center:number[];phase:string}[]},launch(){}};
  let writes=0;
  const data=atlasSave(),home={a:{s,ctx:{THREE},game:{forms:{},ui:{toast(){}}},data,save:{write(){writes++;}}},
    scene:new THREE.Scene(),t:{r:{id:'world-slices/vol01/'+slug},height,top:height,water:()=>undefined}};
  const g=new ClassicGame(home as any,course);
  const [x,z]=course.origin;
  const move=(u:number,v:number,y=0)=>{s.position=[x+u,y,z+v];g.tick(.05);};
  const enter=()=>{move(-3,0);move(-1.9,0);};
  const land=(i:number)=>{const [u,v]=course.targets[i];s.grounded=false;move(u,v,.6);s.grounded=true;move(u,v);};
  return {s,g,move,enter,land,data,writes:()=>writes};
}
test('every classic destination has one distinct trackable game, bilingual guide and outside approach',()=>{
  for(const c of classicCourses){
    const region=regions.find(r=>r.id.endsWith('/vol01/'+c.slug))!;
    assert.equal(region.points.filter(p=>p.key===c.key && p.kind==='poi').length,1);
    assert.ok(Math.hypot(...c.approach)>2);
    const {g}=fixture(c.slug);
    assert.ok(g.help().every(pair=>pair.every(Boolean)));
    g.dispose();
  }
});
test('visible hoop clears sloping sand around the entire circumference and the mould has a low passage',()=>{
  const ground=(x:number,z:number)=>(x-1441)*.21+(z-103)*.08;
  const {g}=fixture('egypt',ground), entrance=g.toys.entrance;
  const ring=entrance.children[0];entrance.updateMatrixWorld(true);
  const verts=ring.geometry.attributes.position,p=new THREE.Vector3();
  for(let i=0;i<verts.count;i++){
    p.fromBufferAttribute(verts,i).applyMatrix4(ring.matrixWorld);
    assert.ok(p.y>ground(p.x,p.z)+.04);
  }
  const [x,y,z]=g.toys.points[0];
  g.toys.art.root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(x-1,y+.25,z),new THREE.Vector3(1,0,0),0,2);
  assert.equal(ray.intersectObject(g.toys.art.root,true).length,0);
  ray.ray.origin.y=y+.62;
  assert.ok(ray.intersectObject(g.toys.art.root,true).length);
});
test('entry needs a physical crossing at the right height and needs another after travel',()=>{
  const {g,move,enter}=fixture('brazil');
  move(0,0);assert.equal(g.state,'outside');
  move(-3,0,5);move(-1,0,5);move(0,0);assert.equal(g.state,'outside');
  enter();assert.equal(g.state,'ready');assert.equal(g.elapsed,0);
  move(0,18);assert.equal(g.state,'outside');enter();assert.equal(g.state,'ready');
  g.suspend();move(0,0);assert.equal(g.state,'outside');
});
test('a landing drives the bellows, three compressions and basket landing settle once',()=>{
  const {g,enter,land,writes}=fixture('kenya');enter();land(1);assert.equal(writes(),0);
  for(let i=1;i<=3;i++){land(0);assert.equal(g.step,i);}
  assert.equal(writes(),0);land(1);assert.equal(writes(),1);
});
test('wooden mould requires a flattened traversal from the near side, then a landing',()=>{
  const {g,s,move,land,enter,writes}=fixture('egypt');enter();
  move(4,0);move(5,0);move(6,0);assert.equal(g.step,0);
  s.spread=1;
  for(const [x,z] of g.course.targets.slice(0,2)){
    move(x-1,z);move(x-.5,z);move(x+.65,z);
  }
  assert.equal(g.step,2);move(...g.course.targets[2]);assert.equal(writes(),0);
  land(2);assert.equal(writes(),1);
});
test('lotus checks the current worker generation and actual companion position',()=>{
  const {g,s,move,enter,writes}=fixture('india');enter();
  for(const [n,x] of [[0,2],[1,10]]){
    move(x,0);s.keys.add('KeyG');move(x,0);s.keys.clear();
    move(x,10);assert.equal(g.step,n);
    s.latest.shots=[{center:[1630+x,0,-5],phase:'active'}];s.latest.generation=0;move(x,10);assert.equal(g.step,n);
    s.latest.generation=1;move(x,10);assert.equal(g.step,n+1);
  }
  assert.equal(writes(),1);
});
test('record and merge preserve first result, fastest time and old saves',()=>{
  const key='world-slices/vol01/egypt/sand-cat',a=atlasSave(),b=atlasSave();
  a.classic![key]=recordClassic(undefined,52);b.classic![key]=recordClassic(a.classic![key],40);
  assert.deepEqual(mergeAtlas(a,b).classic[key],{first:52,best:40});
  assert.deepEqual(atlasSave({classic:{[key]:{first:2,best:NaN}}}).classic,{});
});
test('wider spread reaches a coconut that would pass beside a rounded body',()=>{
  function serve(spread:number){
    const {g,s,enter,move}=fixture('brazil');enter();s.spread=spread;
    for(let i=0;i<122;i++)move(0,.93);
    return g.step;
  }
  assert.equal(serve(0),0);assert.equal(serve(1),1);
});
test('geyser launches the character, retains a missed checkpoint and validates three landings',()=>{
  const {g,s,enter,move,land,writes}=fixture('iceland');enter();
  function launch(i:number){
    const [x,z]=g.course.targets[i];s.grounded=true;s.keys.add('KeyC');
    for(let f=0;f<20;f++)move(x,z);
    s.keys.clear();move(x,z);
    assert.ok(s.velocity[1]>7 && !s.grounded);
  }
  launch(0);land(0);assert.equal(g.step,0);
  for(let i=0;i<3;i++){launch(i);land(i+1);}
  assert.equal(writes(),1);
});
test('wrong shell restarts only its own phrase',()=>{
  const {g,enter,land,writes}=fixture('australia');enter();
  for(const i of [0,1,2,1,2])land(i);
  assert.equal(g.step,3);
  for(const i of [1,0,2])land(i);
  assert.equal(writes(),1);
});
test('river gates require swimming and sandbar finish requires a landing',()=>{
  const {g,s,enter,move,land,writes}=fixture('usa');enter();
  move(3,-8);assert.equal(g.step,0);s.swimming=true;move(3,-8);move(13,-12);
  assert.equal(g.step,2);move(23,1);assert.equal(writes(),0);
  s.swimming=false;s.velocity[1]=6;land(2);assert.equal(writes(),1);
});
test('map pause drops wall time between updates, a replay records one result',async()=>{
  const {g,s,enter,move,land,writes}=fixture('egypt');
  enter();
  const tickThrough=()=>{
    for(const [x,z] of g.course.targets.slice(0,2)){
      move(x-1,z);move(x-.5,z);move(x+.65,z);
    }
    land(2);
  };
  const f=fixture('egypt'); f.enter();f.s.spread=1;
  f.move(4,0);f.move(4.55,0);
  assert.equal(f.g.state,'playing');const old=f.g.elapsed;
  f.g.pause();await new Promise(done=>setTimeout(done,12));f.move(4.55,0);
  assert.equal(f.g.elapsed,old);
  s.spread=1;
  tickThrough();land(2);assert.equal(writes(),1);
  move(-20,0);enter();tickThrough();assert.equal(writes(),2);
});
