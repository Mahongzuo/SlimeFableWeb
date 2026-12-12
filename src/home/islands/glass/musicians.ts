import * as T from 'three';
import {baseLook,type PersonLook} from '../../../../content/people/types';
import {createPersonModel} from '../../people/model';
import type {Build} from './build';
import {crew} from './score';
import {cues} from './signals';
import {turn} from './stroll';

const costumes:Partial<PersonLook>[]=[
  {dress:'jacket',height:1.84,cloth:0x28445e,trim:0xd7ab61,accessory:'scarf',presentation:'feminine',tool:'compass',hair:'waves'},
  {dress:'work-coat',presentation:'feminine',hair:'bun',cloth:0x13655c,accessory:'glasses',tool:'slate',trim:0xffcd79},
  {dress:'suit',age:'elder',hair:'curls',hairColor:0xccc1ad,cloth:0x462542,accessory:'brooch',tool:'brush',height:1.79},
];

export function musicians(b:Build){
  const signal=cues(b.ctx);
  // A travelling lantern leads the slime towards the next station.
  const lamp=new T.Group(),metal=new T.MeshStandardMaterial({color:0xb6843b,metalness:.42,emissive:0x4a250a});
  const flame=new T.Mesh(new T.CylinderGeometry(.094,.079,.208,8),new T.MeshBasicMaterial({color:0xffda83}));
  lamp.add(flame);
  for(const sign of [-1,1]){
    const cap=new T.Mesh(new T.CylinderGeometry(sign>0?.03:.113,sign>0?.129:.067,.066,8),metal);
    cap.position.y=sign*.136;lamp.add(cap);
  }
  const handle=new T.Mesh(new T.TorusGeometry(.063,.011,5,12),metal);
  handle.position.y=.218;lamp.add(handle);
  b.root.add(lamp);
  b.animate.push(t=>{
    const [x,h,z]=b.viewer;
    lamp.visible=(signal.step===1||signal.step===2)&&Math.hypot(x,z)<138;
    if(!lamp.visible){signal.lantern.value.set(0,-100,0);return;}
    const [a,,c]=crew[signal.step],d=Math.max(.1,Math.hypot(a-x,c-z));
    lamp.position.set(x+.85*(a-x)/d+.48*(c-z)/d,h-b.root.position.y+1.05+.083*Math.sin(3*t),z+.85*(c-z)/d-.48*(a-x)/d);
    lamp.rotation.z=.12*Math.sin(2*t);
    signal.lantern.value.copy(lamp.position);
  });
  crew.forEach(([x,y,z],i)=>{
    const actor=createPersonModel({id:'palace-'+i,look:{...baseLook,...costumes[i]}});
    actor.group.position.set(x,y,z);actor.group.userData.walkThrough=true;
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.75});
    mat.onBeforeCompile=s=>{
      s.uniforms.day=b.daylight;
      s.fragmentShader='uniform float day;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        outgoingLight+=diffuseColor.rgb*(1.-smoothstep(.03,.68,day))*
          (.22+vec3(1.,.68,.36)*max(0.,dot(n,vec3(-.53,.46,.71)))+vec3(.24,.48,.76)*max(0.,-n.z));
        #include <opaque_fragment>`);
    };
    actor.group.traverse(o=>{if(o instanceof T.Mesh)o.material=mat;});
    const mark=new T.Mesh(new T.OctahedronGeometry(.138),new T.MeshBasicMaterial({color:0xffce65}));
    mark.position.set(x,y+2.32,z);mark.scale.y=1.56;
    const halo=new T.Mesh(new T.TorusGeometry(.269,.014,6,32),mark.material);
    halo.scale.y=1/1.56;mark.add(halo);
    b.root.add(actor.group,mark);
    b.cleanup.push(()=>{actor.dispose();mat.dispose();});
    const home=i===1?-1.4:-.33;
    actor.group.rotation.y=home;
    const head=actor.group.getObjectByName('head')!,left=actor.group.getObjectByName('leftShoulder')!;
    const arm=actor.group.getObjectByName('rightShoulder')!,elbow=actor.group.getObjectByName('rightElbow')!;
    let last=0,attending=false,chat=0,conduct=0;
    b.animate.push(t=>{
      const dt=T.MathUtils.clamp(t-last,0,.1);last=t;
      const dx=b.viewer[0]-x,dz=b.viewer[2]-z,d=Math.hypot(dx,dz,b.viewer[1]-b.root.position.y-y);
      actor.group.visible=d<95;mark.visible=d<100;
      if(d>=100)return;
      attending=d<(attending?6:4.4);
      const playing=i===2&&signal.show>0,blend=1-Math.exp(-6*dt);
      actor.group.rotation.y=turn(actor.group.rotation.y,playing?0:attending&&d>.15?Math.atan2(dx,dz):home,dt);
      chat+=((attending&&!playing?1:0)-chat)*blend;
      conduct+=((playing?1:0)-conduct)*blend;
      actor.pose('idle',t+i*2);
      const beat=Math.cos(signal.show*4*Math.PI);
      head.rotation.x+=chat*(.26+.09*Math.sin(t*4))+conduct*beat*.1;
      left.rotation.x-=chat*(.64+.19*Math.sin(t*3))+conduct*(1.17-.29*beat);
      arm.rotation.x-=conduct*(1.4+.44*beat)+chat*.19;
      elbow.rotation.x+=conduct*.3;
      arm.rotation.z-=conduct*(.4+.24*Math.sin(signal.show*2*Math.PI));
      actor.group.userData.action=playing?'conduct':attending?'talk':'idle';
      mark.position.y=y+2.37+.082*Math.sin(t*2.8+i);
      mark.rotation.y=t*1.4;
      const active=signal.step===i;
      mark.material.color.setHex(active?0xffc350:0x78d2ca);
      const size=active?Math.min(3.4,1+d*.045):.62;
      mark.scale.set(size,1.56*size,size);
    });
  });
}
