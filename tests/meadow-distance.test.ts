import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GroundMeadow} from '../src/home/foliage/meadow-ground';
import {MeadowSurface} from '../src/home/foliage/meadow-field';
import {tuftAtlas,tuftPixels} from '../src/home/foliage/meadow-lod.js';

test('sports turf crosses the old boundary and honours paths, moved buildings and unloaded plots',()=>{
  const map=new GroundMeadow(), plots=new Map();
  const surface=new MeadowSurface({min:[30,58],max:[80,94]},()=>.79, (x,z)=>z===60?0:1);
  const read=(x:number,z:number)=>map.pixels[2*(z-map.origin.y)*1024+2*(x-map.origin.x)];
  const group=[{surface}];
  map.sync(5,70,group,plots);
  for(const x of [30,31,35,45,50,60,65,71])assert.equal(read(x,89),255);
  assert.equal(read(35,60),0);
  const version=map.texture.version;
  map.sync(6,71,group,plots);
  assert.equal(map.texture.version,version);
  surface.setExclusions([{x:55,z:89,hx:1,hz:1}]);
  map.sync(6,71,group,plots);
  assert.equal(read(55,89),0);
  surface.setExclusions([]);
  map.sync(6,71,group,plots);
  assert.equal(read(55,89),255);
  map.sync(6,71,[],plots);
  assert.equal(read(55,89),0);
  const lot=new MeadowSurface({min:[71,58],max:[80,94]},()=>1,()=>.65);
  plots.set('lot',{surface:lot});
  map.sync(72,90,[],plots);
  assert.equal(read(74,88),166);
  plots.clear();map.sync(72,90,[],plots);
  assert.equal(read(74,88),0);
});

test('streaming island masks keep negative coordinates and leave the next island clean',()=>{
  const map=new GroundMeadow();
  const pix=new Uint8Array(129**2).fill(255);
  pix[4*129+5]=0;
  const release=map.tile(-2500,0,129,pix);
  map.sync(-2428,60,[],new Map());
  const read=(x:number,z:number)=>map.pixels[2*(z-map.origin.y)*1024+2*(x-map.origin.x)];
  assert.equal(read(-2495,4),0);
  assert.equal(read(-2428,60),255);
  release();map.sync(-2428,60,[],new Map());
  assert.equal(read(-2428,60),0);
  map.sync(920,1200,[],new Map());
  assert.equal(read(920,1200),0);
});

test('eight deterministic cutouts, clean mip gutters and one shared texture per engine',()=>{
  const data=tuftPixels(),areas=new Set<number>();
  assert.deepEqual(data,tuftPixels());
  for(let k=0;k<8;k++){
    let area=0,flowers=0;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const p=((y+(k>>2)*128)*512+x+k%4*128)*4;
      if(x<4||x>123||y<4||y>123)assert.equal(data[p],0);
      area+=data[p]/255;flowers+=data[p+2];
    }
    assert.equal(flowers>0,k>=6);
    assert.ok(area>1500&&area<13000);
    areas.add(area);
  }
  assert.equal(areas.size,8);
  const atlas=tuftAtlas(T);
  assert.equal(tuftAtlas(T),atlas);
  assert.ok(atlas.generateMipmaps);
});
