import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {StandingTurn} from '../src/home/forms/standing-turn';
import {gardenSolidProps} from '../src/home/garden-regions';
import {getGuideSections} from '../src/ui/guide-catalog';
test('windmill path is clear and the other tea halls remain',()=>{
  const halls=gardenSolidProps().filter(p=>p.itemId==='build-teahall');
  assert.ok(halls.some(p=>p.id.startsWith('native-harbor-')));
  assert.ok(halls.some(p=>p.id.startsWith('native-lake-')));
  assert.ok(!halls.some(p=>p.id.startsWith('native-park-')));
});

test('the retired ring course is absent from park help',()=>{
  assert.ok(!getGuideSections().some(s=>s.id==='park-rings'));
});

function visitor(){
  const root=new T.Group(),body=new T.Group();
  root.add(body);root.position.set(3,1,-6);
  const bone=(name:string,parent:T.Object3D,x=0,y=0)=>{
    const b=new T.Bone();b.name='mixamorig'+name;b.position.set(x,y,0);parent.add(b);return b;
  };
  const head=bone('Head',bone('Spine2',body));
  function leg(side:string,x:number){
    return bone(side+'Foot',bone(side+'Leg',bone(side+'UpLeg',body,x,.49),0,-.22),0,-.18);
  }
  const left=leg('Left',.12),right=leg('Right',-.12);
  const turn=new StandingTurn(body);
  function frame(target:number|null,dt=1/60){
    body.position.set(0,0,0);
    body.traverse(o=>o.quaternion.identity());
    turn.update(root,body,dt,target);
  }
  return {frame,root,head,left,right};
}

const at=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3());
for(const dir of [1,-1])test('standing turn lifts each foot while planting the other, direction '+dir,()=>{
  const {frame,root,left,right}=visitor();
  const [lead,trail]=dir>0?[left,right]:[right,left];
  const target=dir*Math.PI/3, initial=at(trail);
  for(let i=0;i<7;i++)frame(target);
  assert.ok(at(lead).y>initial.y+.09);
  assert.ok(at(trail).distanceTo(initial)<.002);
  assert.ok(Math.abs(root.rotation.y)<.2);
  for(let i=0;i<7;i++)frame(target);
  const landed=at(lead);
  for(let i=0;i<7;i++)frame(target);
  assert.ok(at(trail).y>initial.y+.09);
  assert.ok(at(lead).distanceTo(landed)<.002);
  for(let i=0;i<10;i++)frame(target);
  assert.ok(Math.abs(root.rotation.y-target)<1e-6);
  assert.ok(Math.abs(at(lead).y-at(trail).y)<1e-6);
});

test('gaze absorbs small changes across the yaw seam and large turns take multiple steps',()=>{
  const {frame,root,head}=visitor();
  root.rotation.y=Math.PI-.05;
  for(let i=0;i<20;i++)frame(-Math.PI+.08);
  assert.equal(root.rotation.y,Math.PI-.05);
  assert.ok(head.rotation.y>.05);
  for(let i=0;i<100;i++){
    const before=root.rotation.y;
    frame(0);
    assert.ok(Math.abs(root.rotation.y-before)<.08);
  }
  assert.ok(Math.abs(root.rotation.y)<1e-6);
});
