import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gridSize,seeds,step,Shelter,weatherBudget,WeatherLoad} from '../src/world/weather/field';
import {precipitation} from '../src/world/weather/precipitation';
import {HomeClimate} from '../src/home/climate';

test('auto sheds far detail before local haze and scattering, manual clears pressure',()=>{
  const load=new WeatherLoad();
  for(let i=1;i<=3;i++){
    for(let j=0;j<48;j++)load.sample(.033,true);
    assert.equal(load.level,i);
  }
  for(let j=0;j<48;j++)load.sample(.016,true);
  assert.equal(load.level,2);
  assert.equal(load.sample(.03,false),0);
});

test('all quality budgets use the same ordered particle prefix and preserve a near layer',()=>{
  assert.deepEqual(Array.from(seeds(1200)),Array.from(seeds(8000).slice(0,4800)));
  for(const {snow,far,tier} of Object.values(weatherBudget)){
    const ids=seeds(snow).filter((_,i)=>i%4===3);
    assert.ok(ids.filter(v=>v<.205).length>snow*.16);
    assert.ok(Math.abs(ids.filter(v=>v>=1-far).length/snow-far)<.04);
    assert.equal(far===0,tier===0);
  }
});

test('wrapped shelter columns follow negative coordinates, newly exposed edges and teleport',()=>{
  const cache=new Shelter();
  let calls=0,delta=0;
  const surface=(x:number,z:number)=>{calls++;return x*2+z+delta};
  function verify(){
    for(let j=cache.z;j<cache.z+gridSize;j++)for(let i=cache.x;i<cache.x+gridSize;i++){
      const wrap=(x:number)=>(x%gridSize+gridSize)%gridSize;
      assert.equal(cache.data[wrap(j)*gridSize+wrap(i)],(2*i+j+1.5)*step+delta);
    }
  }
  cache.update(-.1,-.1,1,surface);
  verify();assert.equal(calls,576);
  assert.ok(!cache.update(-.1,-.1,1.01,surface));
  cache.update(.1,-.1,1.02,surface);
  verify();assert.equal(calls,600);
  cache.update(-230,430,1.03,surface);
  verify();assert.equal(calls,1176);
  delta=7;
  for(let i=0;i<8;i++)cache.update(-230,430,2+i*.1,surface);
  verify();
});

test('weather batches stop behind cover, scale on quality changes and release all resources',()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(),sun=new T.Vector3(0,1,0);
  let calls=0;
  const front=precipitation(T,scene,true,()=>{calls++;return 0});
  const [snow,rain]=scene.children as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>[];
  const tick=(q:keyof typeof weatherBudget,s:number,r:number,blocked=false)=>
    front.update(cam,cam.position,null,720,q,1/60,.45,1,sun,s,r,blocked);
  tick('low',0,0);
  assert.equal(calls,0);
  assert.equal(snow.visible||rain.visible,false);
  for(const q of Object.keys(weatherBudget) as (keyof typeof weatherBudget)[]){
    tick(q,1,0);
    assert.equal(snow.geometry.instanceCount,weatherBudget[q].snow);
    assert.ok(!rain.visible&&snow.visible&&snow.layers.isEnabled(3)&&!snow.layers.isEnabled(1));
    tick(q,.5,.5);
    assert.ok(snow.visible&&rain.visible);
    tick(q,0,1);
    assert.equal(rain.geometry.instanceCount,weatherBudget[q].rain);
    assert.equal(snow.visible,false);
  }
  tick('high',1,1,true);
  assert.equal(snow.visible||rain.visible,false);
  let disposed=0;
  for(const obj of [snow.geometry,rain.geometry,snow.material,rain.material,snow.material.uniforms.shelter.value])
    obj.addEventListener('dispose',()=>disposed++);
  front.dispose();
  assert.equal(disposed,5);
  assert.equal(scene.children.length,0);
});

test('rainbow and interrupted precipitation retain daylight and meltwater semantics',()=>{
  const now=Date.parse('2026-12-12T12:30:00+08:00'),c=new HomeClimate(now);
  c.mode='snow';c.update(200,now);c.mode='rain';c.update(201,now);
  assert.ok(c.weather.rain>0&&c.weather.snow>.6&&c.weather.cover>.6);
  c.mode='rainbow';c.update(301,now);
  assert.ok(c.weather.rainbow>.9&&c.weather.wet>.5);
  c.setTime(0);c.update(311,now);
  assert.equal(c.weather.rainbow,0);
});
