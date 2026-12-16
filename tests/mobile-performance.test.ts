import test from 'node:test';
import assert from 'node:assert/strict';
import {MobileBody,MOBILE_VERTICES} from '../src/slime/mobile-body';
import {isMobileDevice,MobileBudget} from '../src/game/mobile';
import {idlePose,type FrameInput,type Vec,solveCannonLaunch} from '../src/slime/types';
import {extractContacts} from '../src/slime/contact';
import {createWorld} from '../src/slime/world';

function sample():FrameInput {
  return {anchor:[0,0,0],forward:[0,0,-1],velocity:[0,0,0],spread:0,grounded:true,
    recalling:false,impact:0,pose:idlePose(),dt:1/30,quality:'balanced',commands:[],generation:1};
}

test('手机、平板及桌面模式 iPad 走固定模型，触屏电脑保留流体',()=>{
  for(const [userAgent,platform,maxTouchPoints,expected] of [
    ['Android','Linux',0,true],['iPhone','iPhone',5,true],['Macintosh','MacIntel',5,true],
    ['Macintosh','MacIntel',0,false],['Windows','Win32',10,false],['Linux','Linux',5,false]
  ] as const)assert.equal(isMobileDevice({userAgent,platform,maxTouchPoints}),expected);
});

test('30 Hz 节奏与显示刷新率解耦，持续过载先减细节，恢复滞后',()=>{
  for(const hz of [60,90,120]){
    const b=new MobileBudget();let frames=0;
    for(let i=0;i<10*hz;i++)if(b.due(100+i*1000/hz))frames++;
    assert.equal(frames,300);
  }
  const b=new MobileBudget();let time=100;
  const tick=(n:number,dt:number)=>{while(n-->0)b.due(time+=dt)};
  tick(42,50);assert.ok(b.pressure);assert.equal(b.scale,.7);
  tick(90,50);assert.equal(b.scale,.55);
  tick(150,1000/30);assert.equal(b.scale,.55);
  tick(1900,1000/30);assert.equal(b.scale,.85);
  b.reset(false);assert.ok(b.due(100)&&b.due(101));assert.equal(b.pressure,false);
});

test('固定模板复用缓冲，跳跃、落地、伞、攻击、摊开、贴壁和倾斜支撑',()=>{
  const body=new MobileBody(),i=sample(),rest=body.frame(i);
  assert.equal(rest.particleCount,0);assert.equal(rest.count,2448);
  assert.equal(extractContacts(rest,0,true).length,1);
  const pose=(extra:Partial<FrameInput>)=>body.frame({...i,...extra});
  assert.ok(pose({jumpStretch:1,grounded:false}).radii[0][1]>rest.radii[0][1]);
  assert.ok(pose({airBounce:.5}).radii[0][1]<rest.radii[0][1]);
  assert.ok(pose({impact:.5}).radii[0][1]<rest.radii[0][1]);
  assert.ok(pose({glideAmount:1}).radii[0][0]>rest.radii[0][0]*1.7);
  assert.ok(pose({pose:{...idlePose(),active:true,stretch:[1.4,1,1]}}).radii[0][2]>rest.radii[0][2]);
  const flat=pose({spread:1});assert.equal(flat.positions,rest.positions);assert.ok(flat.radii[0][0]>1.2);
  const wall=pose({grounded:false,cling:{point:[0,0,0],normal:[1,0,0]}});
  for(let k=0;k<wall.count*3;k+=3)assert.ok(wall.positions[k]>-.008);
  const sea=pose({waterNormal:[.2,.97,0],submerged:true,grounded:false});
  assert.ok(sea.normals.every(Number.isFinite));assert.equal(extractContacts(sea,0,false).length,0);
  const deck=pose({ridePlane:{normal:[0,1,0],point:[0,3,0]},deckAttached:true,anchor:[0,3,0]});
  assert.ok(deck.centers[0][1]>3);
});

test('五枚分身落地、召回、代次清理，分身占位仍可触发机关',()=>{
  const body=new MobileBody(),i=sample();body.frame(i);
  for(let k=0;k<6;k++)assert.equal(body.launch([k-2,0,-4],i.forward),k<5);
  for(let j=0;j<40;j++)body.frame(i);
  const f=body.frame(i);
  assert.equal(f.count,MOBILE_VERTICES);assert.equal(f.shots.length,5);
  assert.ok(f.shots.every(s=>s.phase==='active'));
  assert.equal(extractContacts(f,0,true).length,6);
  i.recalling=true;
  for(let j=0;j<120;j++)body.frame(i);
  assert.equal(body.shots.length,0);
  body.launch([1,0,-4],i.forward);i.generation++;
  assert.equal(body.frame(i).shots.length,0);
});

test('移动端沿用场景遮挡与单次命中事件，手动高画质仍无粒子',()=>{
  for(const wall of [false,true]){
    const body=new MobileBody(createWorld({surfaces:[],boxes:wall?[{name:'wall',min:[-1,0,-3],max:[1,2,-2.6]}]:[]}));
    const i=sample(),muzzle:Vec=[0,.75,-.6],target:Vec=[0,.75,-5];
    i.quality='high';i.battleTargets=[{id:7,center:target,radius:.52}];
    i.commands=[{type:'launch',target,cannon:{muzzle,start:muzzle,target,gravity:9.8,burstOnEnemy:true,...solveCannonLaunch(muzzle,target)!}}];
    const hits=[];
    for(let t=0;t<30;t++){
      const frame=body.frame(i);i.commands=[];assert.equal(frame.particleCount,0);
      hits.push(...frame.impacts!);
    }
    assert.deepEqual(hits.map(h=>h.targetId),[wall?null:7]);
  }
});
