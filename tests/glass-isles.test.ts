import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWorld} from '../src/slime/world';
import type {Vec} from '../src/slime/types';
import {crew} from '../src/home/islands/glass/score';
import {GlassIsland} from '../src/home/islands/glass/island';
import {glassMaps,localPoint,cliff,palace,pools,lanes} from '../src/home/islands/glass/sites';
import {nearestCoast,surfTable} from '../src/home/islands/glass/surf';
import {outerReserve,coastMargin} from '../src/home/islands/outer/maps';
import {mapRegion,fixedMarkers} from '../src/home/people/locations';
import {harborSegment} from '../src/home/people/map-home-route';
import {walkRoute} from '../src/home/people/map-routing';
import {SEA_LEVEL} from '../src/home/layout';

test('palace pack has valid Blender triangles, a matching distant set and an occlusion field',()=>{
  const buf=gunzipSync(readFileSync(new URL('../public/ocean/glass/palace.bin.gz',import.meta.url)));
  assert.equal(buf.toString('ascii',0,4),'CP03');
  const levels=[0,0,0,0],copies=[0,0,0,0];
  let k=8;
  for(let i=0;i<buf.readUInt32LE(4);i++){
    const [nv,ni,n,glass,lod]=new Uint32Array(buf.buffer,buf.byteOffset+k,5);
    assert.ok(nv>0&&ni>0&&n>0&&glass<=1&&lod<=3);
    assert.equal(ni%3,0);
    const family=new Uint8Array(buf.buffer,buf.byteOffset+k+20+nv*12,nv*4);
    k+=20+nv*16;
    const triangles=new Uint32Array(buf.buffer,buf.byteOffset+k,ni);
    assert.ok(triangles.every(v=>v<nv));
    // The lid is removed by family before the circular water is installed.
    for(let j=0;j<ni;j+=3){
      const a=family[triangles[j]*4+3]===10;
      if(a!==(family[triangles[j+1]*4+3]===10)||a!==(family[triangles[j+2]*4+3]===10))assert.fail('mixed water triangle');
    }
    k+=ni*4;
    assert.ok(new Float32Array(buf.buffer,buf.byteOffset+k,n*5).every(Number.isFinite));
    k+=20*n;
    levels[lod]+=ni*n/3;copies[lod]+=n;
  }
  assert.ok(levels[3]>0&&levels[3]<levels[2]);
  assert.equal(copies[2],copies[3]);
  assert.equal(buf.length-k,2200*1280);
});

test('night bake contains shadowed paths, RGB irradiance and real emitter positions',()=>{
  const buf=gunzipSync(readFileSync(new URL('../public/ocean/glass/palace-light.gz',import.meta.url)));
  const plane=2200*1280,end=plane+112*24*88*3;
  assert.ok(buf.subarray(0,plane).some(v=>v<100));
  assert.ok(buf.subarray(plane,end).some(v=>v>140));
  assert.ok(buf.length>end && (buf.length-end)%16===0);
  const sources=new Float32Array(buf.buffer,buf.byteOffset+end,(buf.length-end)/4);
  assert.ok(sources.every(Number.isFinite));
  assert.ok(sources.some((x,i)=>i%4===0&&Math.abs(x-5.58)<.001&&sources[i+2]===85));
});

for(const m of glassMaps){
  test(m.id+' has dry approaches, water exits and a reversible lifecycle',()=>{
    const scene=new T.Scene(),isle=new GlassIsland(m,scene,undefined);
    const at=(x:number,y:number,z:number)=>localPoint(m.id,x,y,z);
    assert.equal(isle.update(0,0),false);
    assert.equal(isle.update(m.center[0],m.center[1]+96),true);
    const surfaces:Parameters<GlassIsland['extend']>[0]=[],fluids:Parameters<GlassIsland['extend']>[1]=[];
    isle.extend(surfaces,fluids);
    const world=createWorld({boxes:isle.boxes,surfaces,fluids});
    let p=at(0,1.1,96);
    const walk=(x:number,z:number)=>{
      const [a,,b]=at(x,0,z);
      const q=harborSegment(world,p,a,b);
      assert.ok(q,'blocked '+p+' to '+[x,z]);
      p=q;
    };
    assert.equal(mapRegion(p),m.id);
    assert.equal(world.support(p[0],p[2]),p[1]);
    assert.equal(isle.readyAt(p[0],p[2]),true);
    assert.ok(isle.bed(m.center[0]-13,m.center[1]+100)!<SEA_LEVEL-1);
    const lane=lanes[m.id];
    for(let i=1;i<lane.length;i++){
      const [x,z]=lane[i-1],[u,v]=lane[i];
      for(let j=0;j<=100;j++){
        const a=x+(u-x)*j/100,b=z+(v-z)*j/100;
        assert.ok(outerReserve(a,b));
        assert.ok(nearestCoast(a,b)>20,'a fixed island obstructs the sailing route');
      }
    }
    const route=walkRoute(at(-4,1.1,94),fixedMarkers.find(s=>s.id===(m.id===palace?'palace-hall':'cliff-baths'))!.position,2,world);
    let step=route.next();
    while(!step.done)step=route.next();
    assert.ok(step.value.length>1,'no marked path');
    walk(0,69);walk(0,45);
    if(m.id===cliff){
      const fork=p;
      walk(0,19);walk(-57,19);walk(-57,12);walk(-57,-15);walk(-44,-15);walk(-44,-13);
      assert.ok(isle.onSlide(p));
      walk(-44,-2);walk(-44,5);assert.ok(isle.onSlide(p));
      p=fork;walk(62,45);walk(62,12);walk(62,-6);
      assert.ok(Math.abs(p[1]-10.4-SEA_LEVEL)<.02);
      assert.equal(fluids.length,7);
      for(const [x,z] of pools){
        const [u,,v]=at(x,0,z);
        assert.equal(world.fluid(u,v),SEA_LEVEL+3.64);
        assert.equal(isle.inlandLevel(u,v),world.fluid(u,v));
      }
    }else{
      walk(0,26.6);
      const crossing=p;
      for(const side of [-1,1]){
        walk(21*side,26.6);
        if(side===1)walk(crew[1][0],crew[1][2]);
        assert.ok(Math.abs(p[1]-4.8-SEA_LEVEL)<.02);
        p=crossing;
      }
      walk(0,7);walk(0,-20);
      const aisle=p;
      for(const side of [-1,1]){
        walk(36*side,-20);
        assert.ok(Math.abs(p[1]-7.4-SEA_LEVEL)<.02);
        p=aisle;
      }
      walk(0,-26);
      assert.ok(Math.abs(p[1]-7.4-SEA_LEVEL)<.02);
    }
    assert.equal(isle.update(0,0),true);
    assert.equal(scene.children.length,0);
    assert.equal(isle.boxes.length,0);
    assert.equal(isle.update(...m.center as [number,number]),true);
    isle.clear();
  });
  test(m.id+' shore samples join across angle zero',()=>{
    const surf=surfTable(),row=new T.Vector4(),data=new T.Vector4();
    for(let i=0;i<256;i++){
      const a=i*Math.PI/128,x=m.center[0]+m.shore[i]*Math.cos(a),z=m.center[1]+m.shore[i]*Math.sin(a);
      assert.ok(Math.abs(coastMargin(m,x,z))<1e-6);
      assert.ok(Math.abs(nearestCoast(x,z,row,data))<1e-6);
      const offset=Math.floor(data.x*surf.image.height)*surf.image.width;
      assert.ok(Math.abs(surf.image.data[offset+i]-m.shore[i])<1e-4);
      assert.equal(row.w,256);
    }
    surf.dispose();
  });
}
