import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWorld} from '../src/slime/world';
import {LAKE,lakeFluid} from '../src/world/map';
import {MagicEnvironment} from '../src/magic/environment';
import {lilyGeometry,frostCasket} from '../src/home/lotus-art';
import {forageModels,woodlandScatter} from '../src/home/forage-art';

function lakeFixture(){
  const world=createWorld({boxes:[],surfaces:[{min:[-80,80],max:[40,145],height:-3}],
    fluids:[lakeFluid,{min:[-60,100],max:[-40,120],level:LAKE.level}]});
  const ctx={scene:new T.Scene(),camera:new T.PerspectiveCamera(),
    grassField:{groundAt:()=>-3,magicCover:()=>0,magicProtected:()=>false}};
  const env=new MagicEnvironment({world,ctx,worker:{postMessage(){}}} as never);
  return {env,world,ctx};
}

test('water breath covers diagonal lake crossings, expires, rewinds and leaves other deep water alone',()=>{
  const {world,env}=lakeFixture();
  const a=new T.Vector3(1.5,.4,108.25),b=new T.Vector3(-6.5,-.405,117.5);
  for(let i=0;i<3;i++){
    env.freezeLakePath(a.clone().lerp(b,i/3),a.clone().lerp(b,(i+1)/3),.12);
  }
  const route=()=>Array.from({length:101},(_,i)=>{
    const p=a.clone().lerp(b,i/100);
    return world.support(p.x,p.z);
  });
  assert.ok(route().every(h=>h===LAKE.level+.05));
  env.apply('frost',new T.Vector3(-48,-.4,111),1.2,1);
  assert.equal(env.inspect(-48,111).ice,0);
  env.update(.1);
  env.apply('fire',b,1.5,1);
  assert.equal(env.inspect(-6,118).ice,0);
  env.update(.1);env.rewind(.11);
  assert.ok(route().every(h=>h===LAKE.level+.05));
  for(let i=0;i<82;i++)env.update(.1);
  assert.ok(route().every(h=>h!==null && h<LAKE.level));
  env.dispose();
});

test('fresh lake ice has a single surface and no interior walls between cells',()=>{
  const {ctx,env}=lakeFixture();
  env.freezeLakePath(new T.Vector3(-6,0,107),new T.Vector3(-6,0,114),.11);
  const ice=ctx.scene.getObjectByName('wild-ice-sheet-fx') as T.Mesh;
  const ray=new T.Raycaster();
  for(let i=0;i<70;i++){
    ray.set(new T.Vector3(-5.84,1,107+i*.1+.014),new T.Vector3(0,-1,0));
    const hits=ray.intersectObject(ice);
    assert.equal(hits.length,1);
    assert.ok(Math.abs(hits[0].point.y-LAKE.level-.05)<1e-5);
  }
  ray.set(new T.Vector3(-5.84,-.43,107),new T.Vector3(0,0,1));ray.far=7;
  assert.equal(ray.intersectObject(ice).length,0);
  env.dispose();
});

test('leaf surface and casket animations remain finite at rest and at both endpoints',()=>{
  const g=lilyGeometry();
  assert.ok(g.attributes.position.count>1000);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const group=new T.Group(),update=frostCasket(group,false);
  const lid=group.getObjectByName('lotus-casket-lid')!.parent!;
  update(10,false);assert.equal(lid.rotation.x,0);
  update(11,true);update(11.5,true);assert.ok(lid.rotation.x>0&&lid.rotation.x<1.92);
  update(13,true);assert.equal(lid.rotation.x,1.92);
  assert.ok(group.getObjectByName('lotus-prize-fx')!.visible);
  const loaded=new T.Group();frostCasket(loaded,true);
  assert.equal(loaded.getObjectByName('lotus-casket-lid')!.parent!.rotation.x,1.92);
});

test('forest harvests have distinct grounded silhouettes with no empty buffers',()=>{
  const models=forageModels();
  assert.equal(models.size,3);
  const vertices=new Set<number>();
  for(const model of models.values()){
    const bounds=new T.Box3().setFromObject(model);
    assert.ok(bounds.min.y<0&&bounds.max.y>.45&&bounds.max.y<.85);
    const geo=(model.children[0] as T.Mesh).geometry;
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.equal(geo.attributes.position.count,geo.attributes.color.count);
    vertices.add(geo.attributes.position.count);
  }
  assert.equal(vertices.size,3);
  for(const cones of [true,false]){
    const g=woodlandScatter(cones);
    assert.ok(g.index!.count/3<=280);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
  }
});
