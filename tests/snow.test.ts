import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorld,floorKey} from '../src/slime/world';
import {applyDelta,fresh,imprint,key,recover,snowAt,sweep,type Tile,type SnowField} from '../src/world/snow/field';
import {deckFaces,noSnowFaces,snowGround} from '../src/world/snow/receivers';
import {SnowRuntime} from '../src/world/snow/runtime';
import {Scene} from 'three';
import {HomeClimate} from '../src/home/climate';
import {substrate,sheltered} from '../src/world/snow/ground';
import {grid,detail} from '../src/world/snow/surface';
import type {Deposit} from '../src/slime/contact';

test('melting snow wets dry paving, rain accelerates thaw and the ground dries again',()=>{
  const noon=Date.parse('2026-12-12T12:00:00+08:00');
  function thaw(mode:'clear'|'rain'){
    const c=new HomeClimate(noon);
    c.mode='snow';c.update(600,noon);
    c.mode=mode;c.update(622,noon);return c;
  }
  const c=thaw('clear');
  assert.ok(c.weather.wet>.2);
  assert.ok(thaw('rain').weather.cover<c.weather.cover);
  c.update(1100,noon);assert.ok(c.weather.wet<.01);
});
function ground(){
  const w=createWorld({boxes:[],surfaces:[{min:[-8,-8],max:[8,8],height:2}]});
  const tile=substrate(w,{id:'sea'},0,0),field={cover:1,tiles:new Map([[0,tile]])};
  w.definition.snow=field;
  return {w,tile,field};
}
const body=(x:number,z:number,id=0):Deposit=>({id,center:[x,2.18,z],radius:.4,element:0,strength:1,contour:Array(32).fill(.4)});
function press(tile:Tile,time=0){
  const track=fresh();
  tile.pressure=track.pressure;
  sweep(body(.45,1.5),body(2.55,1.5),0,0,s=>imprint(tile,track,s,time));return track;
}
test('snow follows the exposed storey, never displaces seawater, rooms or the underside of a bridge',()=>{
  const {w}=ground();
  w.boxes.push({min:[.3,4,.3],max:[2.7,4.2,2.7],name:'bridge'});w.refreshBoxes();
  w.definition.fluids=[{min:[-3,-3],max:[3,3],level:2.6}];
  const tiles=new Map([[0,substrate(w,{id:'sea'},0,0)]]);
  w.definition.snow={cover:1,tiles};
  assert.equal(w.support(1,1,2,true),2);
  assert.ok(w.support(1,1,5,true)!>4.3);
  assert.equal(w.support(1,1,5,true,true),4.2);
  assert.equal(w.support(0,0,2),2.46);
  assert.equal(sheltered('crystal-palace',846,-352),true);
  assert.equal(sheltered('cliff-house',-754,959),true);
  assert.equal(sheltered('home',-21,12),true);
});
test('park props and the two pavilion roof proxies never become horizontal snow planes',()=>{
  const height={x0:0,z0:0,w:4,h:4,cell:1,data:new Float32Array(16).fill(1.74)};
  const w=createWorld({surfaces:[{min:[-2,-2],max:[5,5],height:0}],heights:[height],boxes:[
    {name:'cook-stove',min:[0,0,0],max:[1,1.8,1]},
    {name:'quay-pavilion-1-roof',min:[1.6,2,1.6],max:[3,3,3]},
    {name:'quay-pavilion-2-roof-top',min:[2,3,2],max:[2.6,3.6,2.6]},
    {name:'park-stall-roof--1',min:[1.4,2,0],max:[3,3,1]},
  ]});
  const tile=substrate(w,{id:'home'},0,0);
  w.definition.snow={cover:1,tiles:new Map([[0,tile]])};
  assert.equal(Math.max(...tile.floor),0);
  assert.equal(w.support(.5,.5),1.8);
  assert.equal(w.support(.5,1.5),height.data[0]);
  assert.equal(w.support(2.2,2.2),3.6);
  assert.equal(w.support(2.2,.4),3);
  assert.equal(snowAt(w.definition.snow,2.2,2.2,0),0);
  assert.ok(snowAt(w.definition.snow,.5,.5,0)>0);
  deckFaces.set(height,[0,1,0,0,1,3,3,1,0]);
  assert.equal(snowGround(w).support(.5,.5),1);
});
test('atlas art can opt a roof out of snow without changing its physical triangles',()=>{
  const triangles=[0,2,0,0,2,3,3,2,0, 0,1,0,0,1,3,3,1,0];
  noSnowFaces.set(triangles,new Set([0]));
  const w=createWorld({triangles,boxes:[],surfaces:[]});
  assert.equal(w.support(.5,.5),2);
  assert.equal(snowGround(w).support(.5,.5),1);
});
test('ice replaces the base floor before snow is added, without raising the water',()=>{
  const {w,field}=ground();
  w.definition.magicFloor={pits:{},ice:{[floorKey(1,1)]:2.6}};
  w.definition.fluids=[{min:[-3,-3],max:[3,3],level:2.3}];
  field.tiles.set(0,substrate(w,{id:'sea'},0,0));
  assert.equal(w.support(1,1,Infinity,true,true),2.6);
  assert.ok(w.support(1,1)!>2.74);
  assert.equal(w.support(2,2),2.3-.14);
});
test('empty worker contact frames keep moving on the ground but never bridge a jump',()=>{
  const {w}=ground(),q=new SnowRuntime(),center=body(.5,1.5);
  const actor={world:w,position:[.5,2.1,1.5],grounded:true,velocity:[0,0,0],
    decals:{snowEpoch:0,snowSequence:1,snowContacts:[center]},surfaceOffset:()=>[0,0,0],syncSnow:()=>{}};
  const config={district:{id:'sea'},parent:new Scene(),preset:'low' as const,cover:1,flying:false,crunch:()=>{}};
  const tick=()=>q.tick(actor as unknown as Parameters<SnowRuntime['tick']>[0],.04,config);
  tick();
  actor.decals.snowContacts=[];
  for(let i=0;i<6;i++){actor.position[0]+=.2;actor.decals.snowSequence++;tick();}
  assert.ok(snowAt(q.field,1.52,1.5,2)<.09);
  actor.grounded=false;actor.position[0]=2.6;tick();
  assert.ok(snowAt(q.field,2.6,1.5,2)>.14);
  q.clear(actor as unknown as Parameters<SnowRuntime['clear']>[0]);
});
test('snow track changes support, leaves a raised rim and refills within 72s',()=>{
  const {w,tile,field}=ground(),base=snowAt(field,1.5,1.5,2);
  assert.ok(base>.15&&base<.22);
  const track=press(tile);
  for(let i=10;i<50;i++)assert.ok(snowAt(field,i*.05,1.5,2)<.09);
  assert.ok(Math.min(...track.pressure)<0);
  assert.equal(Math.max(...track.pressure),64);
  for(let t=1;t<5;t++)sweep(undefined,body(1.5,1.5),1,0,s=>imprint(tile,track,s,t));
  assert.equal(Math.max(...track.pressure),90);
  assert.ok(w.support(1.5,1.5)!>2);
  recover(track,77);assert.equal(w.support(1.5,1.5),2+base);
});
test('snow sweep does not connect teleport endpoints and follows the actual clone contour',()=>{
  const {tile}=ground(),track=fresh(),d=body(1.5,1.5,8);
  d.contour=d.contour.map((_,i)=>i===0?.1:.4);
  let count=0;
  sweep(body(-1.6,1.5,8),d,0,0,s=>{imprint(tile,track,s,2);count++});
  assert.equal(count,1);
  assert.ok(track.pressure[30*61+34]<=0);assert.ok(track.pressure[30*61+26]>0);
});
test('snow tile edges agree including negative coordinates and incremental worker copies',()=>{
  const {w,tile,field}=ground(),left=substrate(w,{id:'sea'},-1,0);
  field.tiles.set(key(-1,0),left);
  for(const b of [tile,left]){
    const t=fresh();b.pressure=t.pressure;
    sweep(undefined,body(0,1.4),0,0,s=>imprint(b,t,s,1));
  }
  let copy:SnowField|undefined=applyDelta(undefined,structuredClone({cover:1,reset:true,set:[tile,left],remove:[]}));
  assert.ok(Math.abs(snowAt(field,.0001,1.4,2)-snowAt(copy!,-.0001,1.4,2))<.001);
  copy=applyDelta(copy,{cover:.5,set:[],remove:[0],reset:false});
  assert.equal(copy!.tiles.size,1);
  assert.equal(applyDelta(copy,{cover:0,set:[],remove:[],reset:true}),undefined);
});
test('snow mesh top and collision agree on all four quality grids, steep joins are clipped',()=>{
  const {tile,field}=ground();press(tile);
  for(const [,n] of Object.values(detail)){
    const {position,layer,index}=grid(tile,n);
    assert.equal(index.length,6*n*n);
    for(let i=0;i<position.length;i+=3){
      const x=position[i],z=position[i+2],k=i/3*2;
      if(x===3||z===3)continue;
      assert.ok(Math.abs(layer[k]*(1-layer[k+1])-snowAt(field,x,z,2))<.001);
    }
  }
  tile.floor[0]=5;
  assert.ok(!grid(tile,12).index.includes(0));
});
