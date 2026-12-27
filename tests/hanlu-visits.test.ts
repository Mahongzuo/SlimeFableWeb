import test from 'node:test';
import assert from 'node:assert/strict';
import {rooms,guests,visitRoom,TideGame,Pairs} from '../src/home/hanlu-games';
import {housePoint,houseColliders,HOUSE} from '../src/home/ninglu-layout';
import {createWorld} from '../src/slime/world';
import {gardenPlantPads} from '../src/home/garden-regions';

test('eight furnished rooms have distinct prompts on both floors and clear visitor positions',()=>{
  const boxes=houseColliders();
  for(const [i,r] of rooms.entries()){
    const h=i<4?.1:3.38;
    assert.equal(visitRoom(housePoint(r.x,-4.9,h)),r);
    assert.equal(visitRoom(housePoint(r.x,-2.58,h)),undefined);
    const [x,y,z]=housePoint(r.seat,r.z,h);
    const overlaps=boxes.filter(b=>b.min[1]<y+1.3&&b.max[1]>y+.01&&x>b.min[0]-.2&&x<b.max[0]+.2&&z>b.min[2]-.2&&z<b.max[2]+.2);
    assert.deepEqual(overlaps,[],r.id);
  }
  assert.equal(visitRoom(housePoint(-.895,-7,2.7)),undefined);
  assert.equal(visitRoom(housePoint(-8,4,.1)),undefined);
  assert.equal(visitRoom(housePoint(8,4,.1)),undefined);
});

test('ordinary boom sees the open doorway, solid jambs, stairwell back wall, floor and roofs',()=>{
  const world=createWorld({indexBoxes:true,boxes:houseColliders(),surfaces:[]});
  const cast=(a:[number,number,number],b:[number,number,number])=>world.cast(housePoint(...a),housePoint(...b),.12,true);
  assert.equal(cast([-8,4,1],[-8,6,1]),null);
  assert.ok(cast([-9,4,1],[-9,6,1]));
  assert.ok(cast([-8,4,1],[-8,4,4]));
  assert.ok(cast([8,4,1],[8,4,4]));
  assert.ok(cast([4,-5,1],[4,-5,4]));
  assert.ok(cast([4,-5,4],[4,-5,8]));
  assert.equal(cast([-.895,-5.8,2.8],[-.895,-5.8,5]),null);
  for(const h of [2,3.25,4,5])assert.ok(cast([-.895,-8.3,h],[-.895,-10,h]));
});

test('no native garden canopy reaches the left bedroom',()=>{
  const [x0,,z0]=housePoint(-10.1,-9.2),[x1,,z1]=housePoint(-6,-3.5);
  for(const p of gardenPlantPads()){
    assert.ok(Math.hypot(Math.max(0,x0-p.x,p.x-x1),Math.max(0,z0-p.z,p.z-z1))>p.r,JSON.stringify(p));
  }
  assert.ok(gardenPlantPads().some(p=>p.x<HOUSE.x-10&&Math.abs(p.z-13.3)<.01));
});

test('tides compare both ways, reject reuse and ties, score last card twice, and finish exactly once',()=>{
  const c=new TideGame();
  c.opponent.splice(0,5,1,2,3,4,5);
  c.tides.splice(0,5,1,-1,1,1,-1);
  assert.equal(c.play(0),false);
  assert.ok(c.play(2));
  assert.equal(c.play(2),false);
  for(const n of [1,3,5,4])assert.ok(c.play(n));
  assert.deepEqual(c.rounds.map(r=>r.gain),[1,1,0,1,2]);
  assert.equal(c.mine,5);assert.equal(c.theirs,0);
  assert.ok(c.done);assert.equal(c.play(4),false);
});

test('each guest has a playable recipe and tune, unmatched tiles turn over on the next choice',()=>{
  for(const g of guests){
    assert.ok(g.recipe.length===3&&g.recipe.every(n=>n>=0&&n<4));
    assert.ok(g.song.length===5&&g.song.every(n=>n>=0&&n<5));
  }
  const pairs=new Pairs();
  pairs.tiles=[0,1,2,3,0,1,2,3];
  for(const i of [0,0,1])pairs.flip(i);
  assert.equal(pairs.moves,1);assert.deepEqual(pairs.up,[0,1]);
  for(const i of [0,4,1,5,2,6,3,7])pairs.flip(i);
  assert.ok(pairs.done);assert.equal(pairs.moves,5);
});
