import * as T from 'three';
import {workbench,batch,bakeDesk,texture,fibers} from './jan01-chapter';
import type {Stage} from '../level/stage';
import type {MarchRun} from '../templates/march-stage';
import {marchExhibit} from './march-exhibit';

export function buildMarch(stage:Stage,run:MarchRun){
 const b=workbench(stage),{fixed,box,oval,cylinder,part}=b,art=marchExhibit(stage,run.id);
 art.root.position.set(0,.04,-6.85);
 const gold='#ffca63',ink='#213854',milk='#ffefc5',wood='#893d33',jade='#328878';
 const day=Number(run.id.slice(2,4)),gate=run.spec.gate;
 const base=['#456f88','#476868','#845349','#416563','#5a5075','#885944'][(day+gate)%6];
 const print=texture(1024,1024,g=>{
  g.fillStyle=base;g.fillRect(0,0,1024,1024);
  for(let i=0;i<17;i++)for(let j=0;j<7;j++){
   g.fillStyle=(i*7+j*19)%5<2?'#1f203212':'#ffc08c09';
   g.fillRect((j-.5*(i%2))*180,i*64,179,63);
  }
  fibers(g,1024,1024,3800);
  g.lineWidth=3;g.strokeStyle='#ffdc8c99';
  for(const edge of [22,35])g.strokeRect(edge,edge,1024-edge*2,1024-edge*2);
  for(let i=0;i<4;i++){
   g.save();g.translate(i%2?922:102,i<2?102:922);
   for(let j=0;j<8;j++){g.rotate(Math.PI/4);g.beginPath();g.ellipse(25,0,22,8,0,0,7);g.stroke();}
   g.restore();
  }
  g.strokeStyle='#fff2b25c';g.lineWidth=5;g.setLineDash([5,11]);
  g.beginPath();g.moveTo(512,867);
  for(const [x,z] of run.stations)g.lineTo(512+x*102.4,512+z*102.4);
  g.stroke();g.setLineDash([]);
  for(const [x,z] of run.stations){
   g.beginPath();g.arc(512+x*102.4,512+z*102.4,54,0,7);g.fillStyle=base;g.fill();g.stroke();
  }
 });
 const deck=box(stage.toon('#ffffff',{map:print}),0,-.19,0,10,.38,10,fixed,'solid-march');
 deck.userData.walkTarget=true;
 box(wood,0,-.26,-7,10,.52,4,fixed,'solid-display');
 const world=bakeDesk(stage,fixed);
 const decor=b.group();decor.userData.walkThrough=true;
 for(const s of [-1,1]){
  for(let i=0;i<6;i++){
   const z=4.35-1.83*i,h=i===5?2.2:.56;
   cylinder(wood,4.82*s,h/2,z,.11,.15,h,decor);
   cylinder(gold,4.82*s,h+.06,z,.16,.16,.12,decor);
   oval(milk,4.82*s,h+.22,z,.15,.18,.15,decor);
   if(i<5)box(ink,s*4.82,.32,z-.915,.09,.11,1.71,decor);
  }
  for(let j=0;j<3;j++){
   const x=s*(3.34+j*.51),z=-7.6+(j%2)*1.4,h=1.9+(day+j*3)%5*.47;
   cylinder(wood,x,h*.5,z,.085,.18,h,decor);
   for(let k=0;k<4;k++)oval([jade,'#599672','#d77b68','#eab868'][(day+gate+j)%4],x+.42*Math.sin(k*2),h+.36*Math.cos(k*2),z+k*.15,.55,.68,.52,decor);
  }
 }
 batch(decor);
 const circle=new T.TorusGeometry(.59,.052,8,36);
 const pads=run.stations.map(([x,z])=>{
  const m=part(circle,gold,x,.09,z,1,1,1,b.root);m.rotation.x=Math.PI/2;return m;
 });
 const active=stage.toon(gold),done=stage.toon('#62efd5'),future=stage.toon('#c9aa79');
 const target=b.group();
 for(const [i,col] of [gold,'#bb503c',milk].entries()){
  const r=.45-i*.15;cylinder(col,0,.18+i*.105,0,r,r,.1,target);
 }

 batch(target);
 const pulse=part(new T.TorusGeometry(.55,.035,7,36),milk,0,.08,0,1,1,1,target);
 pulse.rotation.x=Math.PI/2;
 const aura=stage.glow('#91fff0',1.35,.62);b.root.add(aura);
 const wave=part(new T.TorusGeometry(.61,.024,6,40),milk,0,.15,0,1,1,1,b.root);wave.rotation.x=Math.PI/2;
 const stars=[-1,1].map(s=>part(new T.OctahedronGeometry(.21),gold,s*3.54,.74,-s*1.08,1,1,1,b.root));
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.066),active,28);
 sparks.frustumCulled=false;b.root.add(sparks);
 const mat=new T.Matrix4();
 return {world,root:b.root,update(t:number,x:number,z:number,flash:number){
  art.update(t,run.end>=0?1:run.index/(run.steps.length-1),run.end);
  pads.forEach((m,i)=>{
   m.material=run.end>=0||i<run.index?done:i===run.index?active:future;
   m.scale.setScalar(i===run.index?1+.08*Math.sin(t*5):.56);
  });
  aura.position.set(x,.24,z);
  pulse.scale.setScalar(1.18+.18*Math.sin(t*4));
  wave.visible=run.timed;
  wave.position.set(run.target[0],.15,run.target[1]);
  wave.scale.setScalar(1+Math.abs(run.pulse-.5)*1.9);
  wave.material=run.ready?done:future;
  target.visible=run.move==='cast';target.position.set(run.target[0],0,run.target[1]);
  for(const m of stars){
   m.rotation.y=t*2;m.position.y=.69+.13*Math.sin(t*3);
   if(m.visible&&Math.hypot(m.position.x-x,m.position.z-z)<.62){m.visible=false;run.stars++;}
  }
  const burst=run.end>=0?Math.min(1,run.end*.54):flash;
  sparks.count=burst>0&&burst<1?28:0;
  const [px,pz]=run.stations[Math.max(0,run.index-1)];
  for(let i=0;i<sparks.count;i++){
   const r=burst*(run.end>=0?5:1.6),a=i*2.4;
   mat.makeScale(1-burst,1.8*(1-burst),1-burst).setPosition((run.end>=0?0:px)+Math.cos(a)*r,.2+Math.sin(burst*Math.PI)*(run.end>=0?4:1.2)*(1+i%3*.27),(run.end>=0?-6:pz)+Math.sin(a)*r);
   sparks.setMatrixAt(i,mat);
  }
  if(sparks.count)sparks.instanceMatrix.needsUpdate=true;
 }};
}
