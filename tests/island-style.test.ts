import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {freshSave,migrateAndSanitizeSave,mergeSaveData} from '../src/game/save-codec';
import {mark,readJourney} from '../src/journey/state';
import {claimStarter} from '../src/life/companion-care';
import {starterIds} from '../src/life/companion-catalog';
import {sportsLog} from '../src/life/sports';
import {setLocale} from '../src/i18n/locale';
import {collected,earned,faces,inHome,palLine,readWear,rememberDiscovery,styles,wear} from '../src/keepsakes/collection';
import {houseDefault,layout} from '../src/home/houses/design';
import {crown,Ornament} from '../src/keepsakes/ornament';
import {loanCamera,Orbit,shoot,snapshot} from '../src/keepsakes/camera';
import {FaceDirector} from '../src/slime/face';

test('old island milestones supply seven accessories without time gates or duplicate grants',()=>{
  const save=freshSave(),j=save.journey=readJourney();
  assert.deepEqual(collected(save),[]);
  save.life.dex['fish-koi']={first:123,n:0};
  assert.equal(earned(save,'straw'),false);
  save.life.dex['fish-koi'].n++;
  for(const project of ['park','sky','market','fair'])mark(j,'event/'+project);
  assert.equal(earned(save,'trail'),false,'a rehearsal is not the opening');
  mark(j,'order/fair');
  sportsLog(save.life).matches=1;
  save.life.records['harvest/finish']=1;
  assert.equal(earned(save,'sunhat'),false);
  save.life.records['welcome/arrival']=1;
  const before=structuredClone(save);
  assert.deepEqual(collected(save),styles);
  assert.deepEqual(collected(migrateAndSanitizeSave(save).data),styles);
  assert.deepEqual(save,before);
});

test('locked previews do not persist, hiding is reversible, failed writes restore the last selection',()=>{
  const save=freshSave(),j=save.journey=readJourney();
  assert.equal(wear(save,'clip',false,()=>{throw Error('locked item');}),false);
  mark(j,'event/park');
  assert.ok(wear(save,'clip',false,()=>true));
  const old=structuredClone(save);
  assert.ok(wear(save,'clip',true,()=>true));
  assert.deepEqual(readWear(mergeSaveData(save,old)),{id:'clip',hidden:true});
  assert.equal(wear(save,undefined,false,()=>false),false);
  assert.deepEqual(readWear(save),{id:'clip',hidden:true});
  assert.ok(wear(save,undefined,false,()=>true));
  assert.deepEqual(readWear(migrateAndSanitizeSave(save).data),{id:undefined,hidden:false});
  j.choices['show/keepsake']={value:'prototype',at:1};
  assert.equal(readWear(save).id,undefined);
  assert.equal(readWear(old).id,'clip');
});

test('discovery remembers the activity once, respects the current companion and has a gull fallback',()=>{
  const save=freshSave(),j=save.journey=readJourney();
  mark(j,'event/park');
  rememberDiscovery(save,[],true);
  assert.equal(j.choices['learn/keepsake'],undefined);
  const done=rememberDiscovery(save,[]);
  const record=j.choices['learn/keepsake'];
  assert.equal(record.value,'clip');
  rememberDiscovery(save,done);
  assert.equal(j.choices['learn/keepsake'],record);
  setLocale('en');
  try{
    assert.match(palLine(save,'clip'),/Seagull.*treasure pin/);
    assert.ok(claimStarter(save.life,starterIds[0]));
    const pet=save.life.home!.ranch!.animals[0];
    pet.following=true;pet.name='Jamie';
    for(const days of [1,3,5,14]){
      const next=migrateAndSanitizeSave(structuredClone(save),Date.now()+86400000*days).data;
      assert.match(palLine(next,'clip'),/^Jamie/);
    }
  }finally{setLocale('zh-CN');}
  assert.match(palLine(save,'clip'),/发夹/);
});

test('the first room reaction requires a shared interior, including a rotated house',()=>{
  const design=houseDefault(),plan=layout(design),room=plan.rooms[0];
  const p:any={x:32,y:3,z:14,yaw:Math.PI/2,house:{design}};
  const here:[number,number,number]=[p.x+room.z,p.y+plan.rise,p.z-room.x];
  assert.ok(inHome(p,here,here));
  assert.ok(!inHome(p,here,[here[0]+24,here[1],here[2]]));
  assert.ok(!inHome(p,here,[here[0],here[1]+design.height,here[2]]));
});

test('accessories follow the main cluster, ignore airborne clones and detach on a form change',()=>{
  const frame={count:3,centers:[[3,4,5]],radii:[[.35,.24,.38]],spread:0};
  const position={array:[3,4.24,5,3,9,5,3.12,4.31,5.05]},cluster={array:[0,1,0]};
  const renderer={frame,geometry:{attributes:{position,cluster}}};
  assert.equal(crown(frame as any,position.array,cluster.array).tip,4.31);
  const model=new Ornament(T),scene=new T.Scene();
  for(const look of styles){
    for(const spread of [0,.32,.86,1]){
      frame.spread=spread;
      model.update(look,scene,renderer,[0,.13,0],[0,0,1],.4,false);
      assert.equal(scene.children.length,1);
      assert.equal(scene.children[0].name,'island-wear-'+look);
      const bounds=new T.Box3().setFromObject(scene.children[0]);
      assert.ok(!bounds.isEmpty()&&Number.isFinite(bounds.max.y)&&bounds.max.y<6);
    }
  }
  model.update(undefined,scene,renderer,[0,0,0],[0,0,1],1,false);
  assert.equal(scene.children.length,0);
  for(const id of Object.keys(faces)){
    const face=new FaceDirector();face.pulse(id as any,.5,110);face.update(1/60,[0,0,0],true,false,false);
    assert.equal(face.mood,id);
  }
});

test('home and planet portraits restore camera and render hooks on every frame and on exceptions',()=>{
  const camera=new T.PerspectiveCamera(63,1.5,.04,400);
  camera.position.set(7,5,2);camera.lookAt(3,2,0);
  const pos=camera.position.clone(),q=camera.quaternion.clone(),up=camera.up.clone();
  const correct=()=>{
    assert.ok(camera.position.equals(pos)&&camera.quaternion.equals(q)&&camera.up.equals(up));
    assert.equal(camera.fov,63);
  };
  const renderCombat=(draw:()=>void)=>draw();
  const ctx={camera,renderer:{domElement:{}},starFrame:()=>{g.stars.surfaceFrame();return true;}};
  const g:any={app:{ctx},slime:{position:[1,0,2],forward:[0,0,1],renderCombat},stars:{active:false},atlas:{active:false}};
  const orbit=new Orbit(g);
  orbit.zoom(100);orbit.turn(400,900);
  const restore=snapshot(camera);orbit.frame(camera);restore();correct();
  let count=0;
  const done=loanCamera(g,orbit,()=>undefined,()=>count++);
  g.slime.renderCombat(()=>assert.equal(camera.fov,44));correct();
  assert.throws(()=>g.slime.renderCombat(()=>{throw Error('interrupted');}));correct();
  done();assert.equal(g.slime.renderCombat,renderCombat);
  const surfaceFrame=()=>{},starFrame=ctx.starFrame;
  g.stars={active:true,camera,surfaceFrame,walker:{n:new T.Vector3(1,0,0),ground:{point:()=>new T.Vector3(4,0,0)},q:new T.Quaternion()}};
  const off=loanCamera(g,orbit,()=>undefined,()=>count++);
  ctx.starFrame();correct();off();
  assert.equal(g.stars.surfaceFrame,surfaceFrame);assert.equal(ctx.starFrame,starFrame);
  assert.equal(count,2);
  shoot({width:0,height:0} as any,false,ok=>assert.equal(ok,false));
});
