import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { courseFor, courseRegion } from '../src/world-atlas/core/classic';
import { scenicCourses } from '../src/world-atlas/core/scenic-courses';
import { regions } from '../src/world-atlas/core/catalog';
import { atlasSave, mergeAtlas } from '../src/world-atlas/persistence/state';
import { ClassicGame } from '../src/world-atlas/gameplay/classic-game';

for(const course of scenicCourses)test(course.title[0]+' · actions, ending, replay and score',()=>{
  const region=regions.find(r=>r.id===courseRegion(course))!;
  assert.equal(courseFor(region.id),course);
  assert.equal(region.points.filter(p=>p.key===course.key).length,1);
  const s={position:[0,0,0],spread:0,grounded:true,swimming:false,setMood(){}};
  let writes=0;
  const data=atlasSave(),home={
    a:{s,ctx:{THREE},time:0,game:{forms:{},ui:{toast(){}}},save:{write(){writes++;}},data},
    t:{r:region,height:()=>0,top:()=>0,water:()=>undefined},scene:new THREE.Scene(),
  };
  const game=new ClassicGame(home as any,course);
  const move=(x:number,z:number,y=0)=>{
    s.position=[course.origin[0]+x,y,course.origin[1]+z];
    home.a.time+=.05;game.tick(.05);
  };
  assert.ok(game.help().every(words=>words.every(Boolean)));
  move(0,0);assert.equal(game.state,'outside');
  move(-4,0);move(-1.5,0);assert.equal(game.state,'ready');
  for (const [i,{at:[x,z],motion}] of course.stations.entries()){
    assert.equal(game.step,i);
    switch(motion){
      case 'take':case 'deliver':move(x,z);break;
      case 'jump':
        move(x,z);assert.equal(game.step,i);
        s.grounded=false;move(x,z,.7);s.grounded=true;move(x,z);break;
      case 'stamp':
        move(x,z);assert.equal(game.step,i);s.spread=1;
        for(let f=0;f<22 && game.step===i;f++)move(x,z);
        s.spread=0;break;
      case 'turn':
        for(let f=0;f<=50 && game.step===i;f++){
          move(x+1.6*Math.cos(f*.14),z+1.6*Math.sin(f*.14));
        }break;
      case 'push':
        move(x-.8,z);
        for(let f=0;f<26 && game.step===i;f++)move(x-.8+f*.17,z);
        break;
    }
    assert.equal(game.step,i+1,motion);
  }
  assert.ok(game.toys.finale.visible);assert.equal(game.state,'done');assert.equal(writes,1);
  const key=region.id+'/'+course.key;
  assert.ok(atlasSave(data).classic![key].best>0);
  game.tick(.05);assert.equal(writes,1);
  game.suspend();move(0,0);assert.equal(game.state,'outside');
  move(-4,0);move(-1.6,0);assert.equal(game.state,'ready');
  game.dispose();
});
test('scores survive mixing old and new volumes',()=>{
  const old=atlasSave(),fresh=atlasSave();
  old.classic!['world-slices/vol01/egypt/sand-cat']={first:51,best:39};
  for(const c of scenicCourses)fresh.classic![courseRegion(c)+'/'+c.key]={first:42,best:30};
  assert.equal(Object.keys(mergeAtlas(old,fresh).classic).length,17);
});
