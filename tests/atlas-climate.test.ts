import test from 'node:test';
import assert from 'node:assert/strict';
import { HomeClimate } from '../src/home/climate';
import { regions } from '../src/world-atlas/core/catalog';
import { lightFor } from '../src/world-atlas/climate/sky';
import { AtlasPlants, family, plantCode } from '../src/world-atlas/climate/plants';

test('Beijing day, twilight and temporary night show share one clock without mutating settings',()=>{
  const noon=Date.parse('2026-04-02T12:00:00+08:00');
  const c=new HomeClimate(noon);
  assert.equal(lightFor(c.sky,false).night,0);
  assert.equal(lightFor(c.sky,true).night,1);
  assert.equal(lightFor(c.sky,false).night,0);
  assert.equal(c.minute,null);
  c.setTime(0);c.mode='rain';c.update(120,noon);
  assert.equal(lightFor(c.sky,false).night,1);
  assert.equal(c.target,'rain');
  c.setTime(1080);c.update(121,noon);
  assert.ok(lightFor(c.sky,false).tint>0);
  c.setTime(360);c.update(122,noon);
  assert.ok(lightFor(c.sky,false).tint<0);
});
test('species codes and two-channel plant changes survive interleaved float transport',()=>{
  for(const [group,species] of ['willow','maple','cherry2','cedar','datepalm','flowers'].entries()){
    assert.equal(family(species),group);
    const n=Math.fround(plantCode(group,.6,.8));
    assert.equal(Math.floor(n/65536),group);
    assert.equal(Math.floor(n/256)%256,153);
    assert.equal(n%256,204);
  }
});
test('all forty sectors use stable local coordinates, separate identities and aligned LOD changes',()=>{
  const names=new Set<string>();
  for(const r of regions){
    const angle=r.i*Math.PI/4-Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
    const u=Math.fround(947*c-61*s),v=Math.fround(-947*s-61*c);
    const levels=[48,112,384].map((cell,i)=>{
      const data=[u,7,v,0,1,1,1,0,1,1,1,0],second=[u+.75,7,v+.18,0,1,1,1,0,1,1,1,0];
      return {vegetation:true,size:7,cell,run:{sig:7,sorted:new Float32Array(i?[...second,...data]:[...data,...second]),
        cells:[{cx:u,cz:v,start:0,n:2}]}};
    });
    const stage={world:{sets:new Map([['cherry',{levels}]]),ctx:{[r.i]:{c,s}}}};
    const field=new AtlasPlants({r,stage} as any);
    const p=field.plantsNear(947,-61,2)[0];
    assert.ok(Math.hypot(p.x-947,p.z+61)<.001);
    names.add(p.id);
    field.paintPlant(p.id,.8,1);
    levels.forEach(({run},i)=>{
      assert.equal(run.sorted[i?23:11],plantCode(2,.8,1));
      assert.equal(run.sorted[i?11:23],plantCode(2,0,0));
      assert.equal(run.sig,-1);
    });
    field.paintPlant(p.id,0,0);
    assert.equal(levels[1].run.sorted[23],plantCode(2,0,0));
  }
  assert.equal(names.size,40);
});

import {readFileSync} from 'node:fs';
import {adaptClimate} from '../scripts/atlas-climate.mjs';
import {Vector3,Vector4,BufferGeometry,Scene,Sphere} from 'three';

test('atlas shortlist and instance uploads preserve every visible LOD through turns, wedge movement and teleports',async()=>{
  const source=readFileSync('src/world-atlas/series/world-slices/upstream/src/world/instances.js','utf8')
    .replaceAll('\r','').replace("'three'",JSON.stringify(import.meta.resolve('three')));
  const patched=adaptClimate('instances.js',source,(s:string,a:string,b:string)=>{
    assert.ok(s.includes(a),a);return s.replace(a,()=>b);
  });
  const load=(s:string)=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
  const old=await load(source),current=await load(patched);
  const range=new Vector4(...old.fadeRange(75,330));
  function create(api:any){
    const geometry=new BufferGeometry();
    geometry.setIndex(Array(270).fill(0));
    const mat={defines:{LODFADE:1},uniforms:{uLod:{value:range}}};
    const level={near:75,far:330,cell:112,size:8,geometry,shadow:3,material:{color:mat,depth:mat}};
    const set=new api.StaticSet('maple',[level]);
    for(let k=0;k<4800;k++){
      const angle=k*2.39996323,dist=320+k%700;
      set.add(Math.sin(angle)*dist,k%12,-Math.cos(angle)*dist,0,1,1,1,k);
    }
    set.finalize(new Scene(),{register(){}});
    return set;
  }
  const reference=create(old),fast=create(current);
  let original=0,optimized=0;
  const eye=new Vector3(),sphere=new Sphere();
  for(let i=0;i<180;i++){
    const angle=Math.floor(i/20)*Math.PI/4,shift=70+32*Math.cos(i*.061);
    eye.set(790*Math.sin(angle)+i%20,12+i%3,-790*Math.cos(angle));
    const frustum={intersectsSphere:(s:Sphere)=>s.center.x-eye.x>-s.radius+(i%5)*25};
    function observed(set:any){
      set.update(eye,frustum,shift,sphere,false);
      const {out,geo}=set.levels[0].run,ids=[];
      for(let j=0;j<geo.instanceCount*12;j+=12){
        const w=Math.round(Math.atan2(out[j],-out[j+2])*4/Math.PI)*Math.PI/4;
        const distance=Math.hypot(out[j]+shift*Math.sin(w)-eye.x,out[j+1]-eye.y,out[j+2]-shift*Math.cos(w)-eye.z);
        if(distance>=range.x&&distance<=range.w)ids.push(out[j+7]);
      }
      return ids;
    }
    assert.deepEqual(observed(fast),observed(reference));
    original+=reference.levels[0].run.geo.instanceCount;
    optimized+=fast.levels[0].run.geo.instanceCount;
  }
  assert.ok(optimized<original*.9);
});
