import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BakedGround,horizontal,seaRoute,walkRoute} from '../src/home/people/map-routing';
import {fixedMarkers,galleryRoute,islandSlotNames,islandSlots,mapRegion,transferMarker,type OuterId} from '../src/home/people/locations';

test('every visitor dock and landmark projects onto its island and the baked walking surface',()=>{
  for(const island of Object.keys(islandSlots) as OuterId[]){
    const bytes=gunzipSync(readFileSync(new URL('../src/home/people/map-'+island+'.bin.gz',import.meta.url)));
    const grid=new BakedGround(island,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2));
    assert.equal(grid.heights.length,641*641);
    assert.equal(islandSlots[island].length,islandSlotNames[island].length);
    assert.equal(islandSlots[island].length,100);
    const xs=islandSlots[island].map(p=>p[0]),zs=islandSlots[island].map(p=>p[2]);
    assert.ok(Math.max(...xs)-Math.min(...xs)>800,island+' x span');
    assert.ok(Math.max(...zs)-Math.min(...zs)>800,island+' z span');
    for(const position of islandSlots[island]){
      assert.equal(mapRegion(position),island);
      assert.ok(Math.abs(grid.surface(position[0],position[2])!-position[1])<.06);
    }
  }
  assert.equal(new Set(fixedMarkers.map(m=>m.id)).size,fixedMarkers.length);
});
test('the upper gallery uses six alternating flights and distinct floor elevations',()=>{
  const bytes=gunzipSync(readFileSync(new URL('../src/home/people/map-four-harbors.bin.gz',import.meta.url)));
  const ground=new BakedGround('four-harbors',new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2));
  const job=walkRoute(galleryRoute[2],galleryRoute.at(-1)!,1,{} as never,ground);
  let route;do{route=job.next();}while(!route.done);
  assert.ok(route.value.length>=9);
  assert.equal(route.value.at(-1)![1],galleryRoute.at(-1)![1]);
  assert.ok(route.value.every((p,i,line)=>!i||Math.abs(line[i-1][1]-p[1])<5));
});
test('foot travel crosses a player-operated gate and sea routes end at the selected berth',()=>{
  for(const island of Object.keys(islandSlots) as OuterId[]){
    assert.equal(transferMarker('home',island)?.id,'outer-chart');
    assert.equal(transferMarker(island,'home')?.id,island+'-homeward');
  }
  assert.equal(transferMarker('four-harbors','atlantis')!.id,'four-harbors-homeward');
  const route=seaRoute([400,-.38,360],'home',[-9,-.38,-122]);
  assert.equal(horizontal(route.at(-1)!,[-9,-.38,-122]),0);
});

test('the harbor route rechecks an old road against a newly built wall and rejoins the road',async()=>{
  const {HomeRoads,harborSegment}=await import('../src/home/people/map-home-route');
  const {homeRoute}=await import('../src/home/people/map-routing');
  const {createWorld}=await import('../src/slime/world');
  const cells:number[]=[];
  for(let i=0;i<20;i++)cells.push(2*i,0,0,i+1<20?i+1:-1,-1,i>0?i-1:-1,-1);
  const roads=new HomeRoads(new Int32Array(cells));
  const world=createWorld({boxes:[{min:[7,0,-2],max:[9,2,2]}],surfaces:[{min:[-40,-40],max:[60,40],height:0}]});
  const job=homeRoute([0,0,0],[38,0,0],1,world,roads);
  let result=job.next();while(!result.done)result=job.next();
  const path=result.value;
  assert.ok(path.some(p=>Math.abs(p[2])>2));assert.deepEqual(path.at(-1),[38,0,0]);
  for(let i=1;i<path.length;i++)assert.ok(harborSegment(world,path[i-1],path[i][0],path[i][2]));
});
