import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {FormCamera,type CameraFighter} from '../src/home/forms/camera';
import {shotTime,type FormId} from '../src/home/forms/moves';
import type {FormPose} from '../src/home/forms/combat';
import {stagedPath} from '../src/home/forms/vendor/shot-path.js';
import type {Vec} from '../src/slime/types';

const idle:FormPose={name:'idle',t:0,duration:1,phase:'idle',speed:0,forward:0,strafe:0,step:0,notes:0,guard:100,stun:0,broken:0,windup:0,recovery:0,hazards:[]};
function film(id:FormId,enemy:boolean,aspect:number,at:Vec,wall=false){
  const [x,y,z]=at,cam=new PerspectiveCamera(60,aspect,.04,8000);
  const mark:Vec=[x+2.5,y+.18,z-3.8],origin=new Vector3(...at);
  const home=origin.clone().add(new Vector3(1.6,1.98,4.6));
  cam.position.copy(home);cam.lookAt(x,y+1,z);cam.updateMatrixWorld();const homeRotation=cam.quaternion.clone();
  const shots=new FormCamera(cam,{support:()=>y-.1,cast(a,b){
    const fence=z+2.7;if(!wall||a[2]>=fence||b[2]<fence)return null;
    const t=(fence-a[2])/(b[2]-a[2]);return {t,point:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),fence]};
  }});
  const rotation=Math.atan2(x-mark[0],z-mark[2])-Math.atan2(5,2.75);
  const cast={originX:mark[0],originZ:mark[2],entryRadius:Math.hypot(2.5,3.8)/Math.hypot(5,2.75),cos:Math.cos(rotation),sin:Math.sin(rotation)};
  const duration=id==='phoebe'?8.1:id==='guardian'?1.79:3.58,end=id==='guardian'?2.32:duration;
  const frames:{pos:Vector3;fov:number}[]=[];
  for(let i=1;i<=Math.ceil(60*(end+.5));i++){
    const t=i/60,caster:CameraFighter={form:id,position:at,pose:idle},other:CameraFighter={form:'slime',position:mark,pose:idle};
    if(t<=duration){
      caster.pose={...idle,name:'ultimate',duration,t,target:mark};
      if(id==='phoebe'){
        const shot=shotTime(t),p=stagedPath(shot,cast);
        caster.pose.cutCast=cast;caster.pose.shotTime=shot;
        caster.position=[mark[0]+p.x*cast.cos+p.z*cast.sin,y,mark[2]+p.z*cast.cos-p.x*cast.sin];
      }
    }else if(id==='guardian'&&t<end){
      caster.pose={...idle,hazards:[{name:'ultimate',kind:'seal',x:mark[0],y:mark[1],z:mark[2],yaw:0,t:t-.96,delay:1.36,spec:{damage:148},spent:false}]};
    }
    shots.beforeFrame();assert.equal(cam.fov,60);
    shots.update(1/60,enemy?other:caster,enemy?caster:other,4.8);
    if(t<end){
      if(i%12===0)frames.push({pos:cam.position.clone().sub(origin),fov:cam.fov});
      assert.ok(cam.position.y>y-.1);
      if(t>.30){
        if(wall)assert.ok(cam.position.z<z+2.702);
        else{
          const s=caster.pose.shotTime??0,subject=id==='phoebe'&&s>=4.42&&s<5.39?caster.position:mark;
          const ndc=new Vector3(subject[0],subject[1]+.9,subject[2]).project(cam);
          assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1,`${id} subject left the frame at ${t}`);
        }
      }
    }else if(t>end+.4){
      assert.equal(cam.fov,60);assert.ok(cam.position.distanceTo(home)<1e-8);assert.ok(cam.quaternion.angleTo(homeRotation)<1e-6);
    }
  }
  return frames;
}
for(const id of ['phoebe','guardian','florolo'] as const)test(id+' Q follows the actual island clearing, player or opponent, in wide and portrait views',()=>{
  for(const aspect of [16/9,9/16]){
    const shots=film(id,false,aspect,[0,0,0]),remote=film(id,true,aspect,[280,32,-440]);
    film(id,true,aspect,[280,32,-440],true);
    assert.equal(shots.length,remote.length);
    for(let i=0;i<shots.length;i++){
      assert.ok(shots[i].pos.distanceTo(remote[i].pos)<1e-7);
      assert.ok(Math.abs(shots[i].fov-remote[i].fov)<1e-8);
    }
    // Preserve the source framing signatures independently of the home camera's normal 60° field.
    if(id==='phoebe')assert.ok(shots.some(s=>Math.abs(s.fov-39)<.01));
    if(id==='guardian')assert.ok(Math.abs(shots.at(-1)!.fov-45)<.01);
    if(id==='florolo')assert.ok(shots.some(s=>s.fov>52.5));
  }
});
test('湫比最后一帧到探索镜头连续，随后收回到玩家正在移动的镜头',()=>{
  const camera=new PerspectiveCamera(60,16/9,.03,100);
  const rig=new FormCamera(camera,{support:()=>0,cast:()=>null});
  const foe:CameraFighter={form:'guardian',pose:idle,position:[5,.13,3]};
  const hero:CameraFighter={form:'phoebe',position:[1.78,.33,2.3],pose:{...idle,name:'ultimate',t:8.08,duration:8.1,
    shotTime:14.28,cutCast:{originX:5,originZ:3,entryRadius:.75,cos:1,sin:0},target:foe.position}};
  const ordinary=(index:number)=>{camera.position.set(6+index*.04,2,9);camera.lookAt(1+index*.02,.9,2);camera.updateMatrixWorld();};
  for(let i=0;i<30;i++){rig.beforeFrame();ordinary(0);rig.update(1/30,hero,foe,4.5);}
  const lastFilmEye=camera.position.clone(),lastFilmFacing=camera.quaternion.clone();
  hero.pose=idle;
  for(let i=1;i<=13;i++){
    rig.beforeFrame();ordinary(i);const home=camera.position.clone(),facing=camera.quaternion.clone();
    rig.update(1/30,hero,foe,4.5);
    if(i===1){
      assert.ok(camera.position.distanceTo(lastFilmEye)<.09);
      assert.ok(camera.quaternion.angleTo(lastFilmFacing)<.025);
    }
    if(i===13){assert.ok(camera.position.distanceTo(home)<1e-7);assert.ok(camera.quaternion.angleTo(facing)<1e-6);}
  }
});
for(const form of ['guardian','florolo'] as const)test(form+' 残留演出的镜头保持在玩家身上，定住的敌方 Q 在解冻后平滑接管',()=>{
  const make=()=>{
    const cam=new PerspectiveCamera(60,16/9,.05,200);
    cam.position.set(1,2,6);cam.lookAt(0,1,0);cam.updateMatrixWorld();
    return {cam,rig:new FormCamera(cam,{support:()=>0,cast:()=>null})};
  };
  const withEnemy=make(),reference=make();
  const hero:CameraFighter={form,position:[1,0,1],pose:{...idle,name:'ultimate',t:1,duration:2,target:[-2,0,-2]}};
  const enemy:CameraFighter={form:'florolo',position:[-2,0,-2],pose:{...idle,name:'ultimate',t:1.3,duration:3.58,target:hero.position}};
  for(let i=0;i<65;i++){
    if(i===30)hero.pose=idle;
    const hold={form,elapsed:1+i/60,duration:3.9};
    withEnemy.rig.beforeFrame();reference.rig.beforeFrame();
    withEnemy.rig.update(1/60,hero,enemy,4.5,hold);
    reference.rig.update(1/60,hero,{...enemy,pose:idle},4.5,hold);
    assert.ok(withEnemy.cam.position.distanceTo(reference.cam.position)<1e-8);
    assert.ok(withEnemy.cam.quaternion.angleTo(reference.cam.quaternion)<1e-6);
  }
  const eye=withEnemy.cam.position.clone(),facing=withEnemy.cam.quaternion.clone();
  withEnemy.rig.beforeFrame();withEnemy.rig.update(1/60,hero,enemy,4.5,null);
  assert.ok(withEnemy.cam.position.distanceTo(eye)<.05&&withEnemy.cam.quaternion.angleTo(facing)<.015);
});
