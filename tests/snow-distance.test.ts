import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial, Scene, ShaderLib} from 'three';
import {climateMaterial, surfaceClimate} from '../src/home/climate-material';
import {createWorld} from '../src/slime/world';
import {groundSnowGLSL, homeSnowEye} from '../src/world/snow/coverage';
import {SnowRuntime} from '../src/world/snow/runtime';
import {detail} from '../src/world/snow/surface';
import {substrate} from '../src/world/snow/ground';
import {snowAt} from '../src/world/snow/field';
import type {SlimeCharacter} from '../src/slime/character';

test('terrain and local snow use one world-space thaw pattern without painting props',()=>{
  function compile(material:any){
    const shader={...ShaderLib.standard,uniforms:{} as Record<string,unknown>};
    material.onBeforeCompile(shader);
    return shader;
  }
  const ground=compile(climateMaterial(new MeshStandardMaterial(),'terrain'));
  assert.equal(ground.uniforms.snowCover,surfaceClimate.snow);
  assert.ok(ground.fragmentShader.includes(groundSnowGLSL));
  assert.ok(!ground.fragmentShader.includes('snowEye'));
  const court=compile(climateMaterial(new MeshStandardMaterial(),'court'));
  assert.equal(court.uniforms.snowCover,surfaceClimate.snow);
  assert.ok(court.fragmentShader.includes(groundSnowGLSL));
  for(const surface of ['flowers','leaves','model','structure'] as const){
    const shader=compile(climateMaterial(new MeshStandardMaterial(),surface));
    assert.ok(!shader.fragmentShader.includes(groundSnowGLSL));
  }
});

test('grass follows the snow window across quality changes and clears it when leaving home',()=>{
  const snow=new SnowRuntime(),parent=new Scene();
  const actor={world:createWorld({surfaces:[{min:[-100,-100],max:[100,100],height:1}],boxes:[]}),
    position:[0,1,0],velocity:[0,0,0],grounded:false,
    decals:{snowEpoch:0,snowSequence:1,snowContacts:[]},syncSnow:()=>{}} as unknown as SlimeCharacter;
  const config={district:{id:'home'},parent,cover:.4,flying:false,crunch:()=>{}};
  for(const preset of ['low','medium','high','ultra'] as const){
    actor.position[0]+=4;
    actor.position[2]-=2;
    for(let i=0;i<90;i++)
      snow.tick(actor,.025,{...config,preset});
    assert.deepEqual([...homeSnowEye.value],[actor.position[0],actor.position[2],detail[preset][0]+3]);
    const mesh=parent.children.find(m=>m.name.startsWith('Snow ')) as any;
    const shader={...ShaderLib.standard,uniforms:{} as Record<string,any>};
    mesh.material.onBeforeCompile(shader);
    assert.deepEqual(shader.uniforms.snowEye.value.toArray(),[...homeSnowEye.value]);
    assert.ok(shader.fragmentShader.includes(groundSnowGLSL));
    assert.ok(snow.depth(actor.position[0],actor.position[2],1)>0);
    assert.equal(snow.depth(actor.position[0]+32,actor.position[2],1),0);
    assert.ok(snow.field.tiles.size<310);
  }
  snow.tick(actor,.025,{...config,district:{id:'sea'},preset:'low'});
  assert.deepEqual([...homeSnowEye.value],[0,0,0]);
  snow.clear(actor);
  assert.equal(parent.children.length,0);
});

test('full-depth grass snow cannot break through raised painted courts or pool decks',()=>{
  for(const name of ['sport-basketball-Ground','sport-swim-Deck']){
    const world=createWorld({surfaces:[{min:[-5,-5],max:[5,5],height:.65}],
      boxes:[{name,min:[1,0,-1],max:[2.2,.79,4]}]});
    const tile=substrate(world,{id:'home'},0,0);
    const field={tiles:new Map([[0,tile]]),cover:1};
    for(const x of [1,1.1,1.8,2.2])assert.ok(.65+snowAt(field,x,1.5,.65)<.79);
    assert.ok(snowAt(field,.5,1.5,.65)>.14);
    assert.ok(snowAt(field,2.75,1.5,.65)>.14);
  }
});
