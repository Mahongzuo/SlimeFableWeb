import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SnowSurface,detail} from '../src/world/snow/surface';
import {BASE,FINE,key} from '../src/world/snow/field';
import {loadRecording,playRecording} from '../src/audio/recordings';
import {playElementSound} from '../src/audio/element-audio';
import {ExplorationAudio} from '../src/audio/exploration';
import {regions} from '../src/world-atlas/core/catalog';

test('a heavy draw cannot delay warmed Q and ground cues past the cold-load deadline',async t=>{
  const started:number[][]=[];
  t.mock.method(globalThis,'fetch',async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{hidden:false}});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');});
  const ctx={
    state:'running',currentTime:1,decodeAudioData:async()=>({}),
    createBufferSource:()=>({playbackRate:{},connect:(next:AudioNode)=>next,start:(...v:number[])=>started.push(v)}),
    createGain:()=>({gain:{},connect:()=>{}}),
  } as unknown as AudioContext;
  const out={} as AudioNode;
  const cast=()=>playElementSound(ctx,out,{weight:'cast',element:0,source:{kind:'skill',slot:'Q',batch:1}});
  const path='environment/snow-1.ogg';
  await Promise.all([loadRecording(ctx,'elements/water.ogg'),loadRecording(ctx,path)]);
  assert.ok(cast());
  playRecording(ctx,out,path,1);
  // No await here. Both starts must precede the expensive first effect frame.
  assert.deepEqual(started,[[0,3.345011,1.24],[]]);
});

test('all five volumes keep the lit ground under clean snow and retain signed impressions',()=>{
  const counts=new Map<number,number>();
  for(const r of regions)counts.set(r.n,(counts.get(r.n)??0)+1);
  assert.deepEqual([...counts.values()],[8,8,8,8,8]);
  const parent=new T.Group(),sun={value:new T.Vector3(0,1,0)};
  const surface=new SnowSurface(T,parent,{G:{uSunDir:sun}});
  const side=BASE+1,pressure=new Int8Array((FINE+1)**2);
  const tile={x:1,z:-2,floor:new Float32Array(side**2),depth:new Float32Array(side**2).fill(.14),pressure};
  const id=key(tile.x,tile.z);
  pressure[0]=64;pressure[pressure.length-1]=-14;
  for(const preset of Object.keys(detail) as (keyof typeof detail)[]){
    surface.draw(id,tile,preset);
    const mesh=parent.getObjectByName('Snow '+id) as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
    const m=mesh.material;
    assert.equal(m.blending,T.CustomBlending);
    assert.equal(m.blendSrc,T.DstColorFactor);
    assert.equal(m.blendDst,T.ZeroFactor);
    assert.equal(m.uniforms.sun,sun);
    assert.equal(m.depthWrite,true);
    assert.match(m.fragmentShader,/mix\(vec3\(1\.\),tint,fade\)/);
    const layer=mesh.geometry.getAttribute('layer');
    assert.ok(layer.getY(0)>.63&&layer.getY(layer.count-1)<-.13);
  }
  surface.dispose();
  assert.equal(parent.children.length,0);
});

test('travel stops the old footsteps, preserves atlas weather and silences movement on return',()=>{
  const loops=new Map<string,number>();
  const fake={set:(path:string,gain:number)=>loops.set(path,gain)};
  const sound=Object.assign(Object.create(ExplorationAudio.prototype),{
    movement:fake,environment:fake,water:{frequency:{setTargetAtTime(){}}},
    ctx:{currentTime:1},islandBuses:[],scene:{},atlasWet:false,
  });
  const body={grounded:true,swimming:false,submerged:false,velocity:[2,0,0]};
  const w={rain:0,wind:.46,cover:1,snow:1,wet:0};
  sound.motion('swim');
  sound.travel(true);
  assert.equal(loops.get('slime/water-loop.ogg'),0);
  sound.atlasStep(.05,body,w,0);
  assert.ok(loops.get('slime/ue-crawl.ogg')!>0);
  assert.ok(loops.get('environment/wind-light.ogg')!>0);
  assert.equal(loops.get('environment/surf.ogg'),0);
  sound.stopAtlasMotion();
  assert.equal(loops.get('slime/ue-crawl.ogg'),0);
  sound.travel(true,'stars');
  sound.atlasStep(.05,body,w,0);
  assert.ok([...loops.values()].every(v=>v===0));
});
