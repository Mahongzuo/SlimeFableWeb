import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MagicEnvironment,splitSolid} from '../src/magic/environment';
import {stoneBoxes} from '../src/home/stone-contact';
import {createWorld,floorKey,pitOffset} from '../src/slime/world';

function fixture(custom:Record<string,unknown>={}){
 const world=createWorld({boxes:[],surfaces:[{min:[-20,-20],max:[20,20],height:0}],fluids:[{min:[8,-2],max:[11,2],level:.4}]});
 const ctx={scene:new T.Scene(),camera:new T.PerspectiveCamera(),grassField:{groundAt:()=>0,magicCover:(x:number)=>x<7?1:0},...custom};
 const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(.7),new T.MeshStandardMaterial(),2);rocks.name='wild-loose-rocks';
 for(let i=0;i<2;i++)rocks.setMatrixAt(i,new T.Matrix4().makeTranslation(2+2*i,.4,0));ctx.scene.add(rocks);
 world.boxes.push(...stoneBoxes(rocks,'wild-loose-rock'));world.refreshBoxes();
 const env=new MagicEnvironment({world,ctx,worker:{postMessage(){}},syncBox(){world.refreshBoxes();}} as never);
 return {env,world};
}
test('wild magic burns, extinguishes, regrows and restores real floor and ice on rewind',()=>{
 const {env,world}=fixture(),p=new T.Vector3();
 env.apply('fire',p,1,1);for(let i=0;i<8;i++)env.update(.1);
 assert.ok(env.inspect(0,0).ash>.2);
 env.apply('frost',p,1,1);assert.equal(env.inspect(0,0).fire,0);
 env.apply('growth',p,1,1);assert.equal(env.inspect(0,0).ash,0);
 env.update(.1);
 env.apply('smash',p,2,1);env.apply('frost',p.set(9,0,0),1,1);env.update(.1);
 assert.ok(world.terrain(0,0)!<-.3);assert.ok((world.support(9,0)??0)>.4);
 env.rewind(.11);assert.equal(world.terrain(0,0),0);assert.equal(env.inspect(9,0).ice,0);
 env.dispose();
});
test('stroke bounds gate solid clipping and debris rewinds',()=>{
 const {env,world}=fixture(),p=new T.Vector3(2,.4,0),plane=new T.Plane(new T.Vector3(0,0,1),0);
 const top=world.support(2,0,Infinity,true);assert.ok(top!>.9);
 env.cut(plane,p,12,()=>false);assert.equal(env.inspect(2,0).shards,0);
 env.cut(plane,p,12,center=>center.x<3);assert.equal(env.inspect(2,0).shards,2);
 assert.equal(world.support(2,0,Infinity,true),0);assert.equal(world.support(4,0,Infinity,true),top);
 env.update(.11);env.rewind(.11);assert.equal(env.inspect(2,0).shards,0);assert.equal(env.targets()[0].broken,false);
 assert.equal(world.support(2,0,Infinity,true),top);env.dispose();
 const halves=splitSolid(new T.BoxGeometry(),new T.Matrix4(),plane);
 for(const [i,g] of halves.entries()){const b=g.boundingBox!;assert.equal(i===0?b.min.z:b.max.z,0);}
});
test('pit collision shares the terrain grid diagonal and preserves arbitrary support boxes',()=>{
 const data={pits:{[floorKey(0,0)]:-1},ice:{}};
 assert.equal(pitOffset(data,.25,.25),-.5);assert.equal(pitOffset(data,.75,.75),0);
 const world=createWorld({magicFloor:data,boxes:[{name:'fixture',min:[-.5,.5,-.5],max:[.5,1,.5]}],surfaces:[{min:[-2,-2],max:[2,2],height:0}]});
 assert.equal(world.support(0,0),1);
});
test('crop and bare soil scorch while buildings and planted beds keep their walk surface',()=>{
 const {env,world}=fixture({grassField:{groundAt:()=>0,magicCover:()=>0,magicProtected:(x:number)=>x>=0},magicCropAt:(x:number,z:number)=>x===2&&z===0});
 for(const x of [-2,0,2]){const p=new T.Vector3(x,0,0);env.apply('fire',p,.55,1);env.apply('smash',p,.6,1);}
 env.update(.5);
 assert.ok(env.inspect(-2,0).ash>.25);assert.ok(world.terrain(-2,0)!<-.12);assert.equal(env.inspect(0,0).ash,0);assert.ok(env.inspect(2,0).ash>.1);
 assert.equal(world.terrain(2,0),0);env.apply('frost',new T.Vector3(2,0,0),1,1);env.apply('growth',new T.Vector3(2,0,0),1,1);assert.equal(env.inspect(2,0).ash,0);env.dispose();
});
test('six-second rewind uses elapsed time when the frame rate does not divide the sample rate',()=>{
 const {env}=fixture();const point=new T.Vector3();
 const step=(n:number)=>{for(let i=0;i<n;i++)env.update(.04);};
 env.apply('fire',point,1,1);step(50);const earlier=env.inspect(0,0).ash;
 step(150);for(let i=0;i<150;i++)env.rewind(.04);
 assert.ok(Math.abs(env.inspect(0,0).ash-earlier)<.05);env.dispose();
});
