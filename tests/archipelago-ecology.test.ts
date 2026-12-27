import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {freshLife,record} from '../src/life/state';
import {ecologyById, ecologyCatalog, ecologyLogKey, ecologyPoint, ecologySea, ecologySeen} from '../src/home/ecology/catalog';
import {ecologySpawnDistance,resolveEcologyAnchor} from '../src/home/ecology/runtime';
import {EcologyObstacles} from '../src/home/ecology/obstacles';
import type {Box} from '../src/slime/types';
import {SEA_LEVEL} from '../src/home/layout';
import {maps,coastMargin} from '../src/home/islands/outer/maps';
import cangque from '../src/home/islands/cangque/placement.json';
import {coastalSeabedHeightAt} from '../src/world/island-coast';

test('there are 216 encounter IDs and 77 ocean encounters, with existing assets and licences',()=>{
  assert.deepEqual(Object.fromEntries(['guest','land','fresh','sea','prehistoric'].map(kind=>
    [kind,ecologyCatalog.filter(s=>s.kind===kind).length])),{guest:16,land:85,fresh:20,sea:70,prehistoric:25});
  assert.equal(ecologyById.size,216);
  assert.equal(new Set(ecologyCatalog.map(s=>s.name)).size,216);
  assert.equal(ecologyCatalog.filter(ecologySea).length,77);
  assert.equal(ecologyCatalog.filter(s=>ecologySea(s)&&s.kind==='prehistoric').length,7);
  const used=new Set<string>();
  for(const species of ecologyCatalog){
    const p=ecologyPoint(species);
    assert.ok([p.x,p.z,p.depth,p.heading,species.length].every(Number.isFinite),species.id);
    const key=JSON.stringify([p.x,p.z,p.depth]);
    assert.ok(!used.has(key),species.id);used.add(key);
    assert.ok(species.source.creator&&species.source.license,species.id);
    if(!species.model){assert.equal(species.source.license,'原创');continue;}
    const file=readFileSync('public'+species.model);
    assert.equal(file.toString('ascii',0,4),'glTF',species.id);
    assert.equal(file.length,species.bytes,species.id);
    assert.equal(createHash('sha256').update(file).digest('hex'),species.sha256,species.id);
  }
});

test('animal observations preserve legacy dex records and count repeated sightings once',()=>{
  const life=freshLife(),carp=ecologyById.get('carp')!,key=ecologyLogKey(carp);
  for(let i=0;i<3;i++)record(life,'fish-carp');
  assert.ok(carp.legacy.includes('fish-koi'));
  assert.equal(ecologySeen(life,carp),false);
  assert.equal(record(life,key),true);
  assert.equal(ecologySeen(life,carp),true);
  assert.equal(life.dex['fish-carp'].n,3);
  assert.equal(Object.keys(life.dex).filter(id=>id.startsWith('ecology-')).length,1);
});

test('seabed and land placement reject obstructions, dry slots and inaccessible depths',()=>{
  const star=ecologyById.get('five-arm-starfish')!,trike=ecologyById.get('triceratops')!;
  const p=ecologyPoint(star);
  const wet={bed:()=>SEA_LEVEL-3.7,isSea:()=>true,ground:()=>SEA_LEVEL-3.7};
  assert.ok(Math.abs(resolveEcologyAnchor(star,p,wet)!.y-(wet.bed()+.025))<1e-5);
  assert.equal(resolveEcologyAnchor(star,p,{...wet,isSea:()=>false}),undefined);
  assert.equal(resolveEcologyAnchor(star,p,{...wet,ground:()=>SEA_LEVEL-95}),undefined);
  const world={...wet,ground:()=>8};
  const land=ecologyPoint(trike);
  assert.equal(resolveEcologyAnchor(trike,land,world)!.y,8);
  assert.equal(resolveEcologyAnchor(trike,land,{...world,ground:(x)=>x*2}),undefined);
});

test('animal envelopes sweep through thin and rotated blockers without treating the floor as a wall',()=>{
  const wall:Box={name:'fence',min:[-.035,0,-2.2],max:[.035,1.5,2.2],yaw:Math.PI/4};
  const trunk:Box={name:'trunk',min:[3.4,0,1.3],max:[3.9,3,1.8]};
  const deck:Box={name:'floor',min:[-10,-.4,-10],max:[10,0,10]};
  const collisions=new EcologyObstacles(),body={radius:.47,bottom:.035,top:.91};
  collisions.reset([wall,trunk,deck],0,0,22);
  assert.equal(collisions.blocked([-3,0,0],[3,0,0],body),true);
  assert.equal(collisions.blocked([0,0,0],[0,0,0],body),true);
  assert.equal(collisions.blocked([-3,0,3],[3,0,3],body),false);
  assert.equal(collisions.blocked([-3,2,0],[3,2,0],body),false);
  assert.equal(collisions.blocked([2,0,2],[4.5,0,2],body),true);
  assert.equal(collisions.blocked([2,0,2.4],[4.5,0,2.4],body),false);
  collisions.reset([deck],0,0,22);
  assert.equal(collisions.blocked([-3,0,0],[3,0,0],body),false);
});

function bakedGround(id:string, originX:number, originZ:number, cellsPerPack:number) {
  const dir='public/ocean/'+id;
  const manifest=JSON.parse(gunzipSync(readFileSync(dir+'/manifest.gz')).toString('utf8'));
  const sizes=new Map<string,number>((manifest.landTiles??manifest.terrains).map(([x,z,n])=>[x+'_'+z,n]));
  const packs=new Map<string,Buffer>();
  const cells=new Map<string,Buffer>();
  return (x:number,z:number)=>{
    const tx=(x-originX)/128,tz=(z-originZ)/128,ix=Math.floor(tx),iz=Math.floor(tz),key=ix+'_'+iz;
    const n=sizes.get(key);
    if(!n)return;
    let data=cells.get(key);
    if(!data){
      const name='r'+Math.floor(ix/cellsPerPack)+'_'+Math.floor(iz/cellsPerPack);
      let pack=packs.get(name);
      if(!pack){pack=readFileSync(dir+'/'+name+'.pack');packs.set(name,pack);}
      const size=pack.readUInt32LE(0),index=JSON.parse(pack.toString('utf8',4,4+size));
      const [offset,length]=index['g'+key],start=4+size+offset;
      data=gunzipSync(pack.subarray(start,start+length));cells.set(key,data);
    }
    const u=(tx-ix)*(n-1),v=(tz-iz)*(n-1),i=Math.floor(u),j=Math.floor(v);
    const a=u-i,b=v-j,k=j*n+i,sample=(index:number)=>data!.readFloatLE(index*4);
    return SEA_LEVEL+(a+b<=1?sample(k)*(1-a-b)+sample(k+1)*a+sample(k+n)*b:
      sample(k+1+n)*(a+b-1)+sample(k+1)*(1-b)+sample(k+n)*(1-a));
  };
}

test('all ecology stations resolve against the shipped island heightfields and water levels',()=>{
  const outer=maps.map(m=>bakedGround(m.id,m.center[0],m.center[1],4));
  const north=bakedGround('cangque',0,cangque.z,5);
  const ground=(x:number,z:number)=>{
    const i=maps.findIndex(m=>coastMargin(m,x,z)<255);
    return i>=0?outer[i](x,z):north(x,z);
  };
  const bed=(x:number,z:number)=>ground(x,z)??coastalSeabedHeightAt(x,z);
  const isSea=(x:number,z:number)=>bed(x,z)<SEA_LEVEL;
  const unresolved=ecologyCatalog.filter(s=>!resolveEcologyAnchor(s,ecologyPoint(s),{ground,bed,isSea}));
  assert.deepEqual(unresolved.map(s=>s.id+' / '+s.zone),[]);
  for(const seed of [1,307,2147483647]){
    for(const s of ecologyCatalog){
      const station=ecologyPoint(s,seed),base=ecologyPoint(s);
      assert.deepEqual(station,ecologyPoint(s,seed));
      assert.equal(station.water,base.water);
      assert.ok(Math.hypot(station.x-base.x,station.z-base.z)<=9.0001);
      assert.ok(resolveEcologyAnchor(s,station,{ground,bed,isSea})||resolveEcologyAnchor(s,base,{ground,bed,isSea}),s.id);
      assert.ok(ecologySpawnDistance(s)<=34);
    }
  }
  assert.notDeepEqual(ecologyPoint(ecologyCatalog[0],1),ecologyPoint(ecologyCatalog[0],307));
});
