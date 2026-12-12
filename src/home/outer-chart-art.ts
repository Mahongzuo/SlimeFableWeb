import * as T from 'three';
import {tx} from '../i18n/locale';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {landmarkBronze,landmarkSlate} from './plaza-art';
import {fitFont,SERIF,tagTexture} from './paper';

function nauticalChart(){
  return tagTexture(T,(g,w,h)=>{
    const r=w/2,c=r;
    const sea=g.createRadialGradient(c,c*.81,12,c,c,r);
    sea.addColorStop(0,'#286d71');sea.addColorStop(1,'#112e3f');
    g.fillStyle=sea;g.fillRect(0,0,w,h);
    g.strokeStyle='#93d8ca2b';g.lineWidth=1;
    for(let i=-6;i<=6;i++){
      const p=c+i*34;g.beginPath();g.moveTo(p,0);g.lineTo(p,h);g.moveTo(0,p);g.lineTo(w,p);g.stroke();
    }
    for(const radius of [.42,.70,.94]){
      g.strokeStyle=radius>.9?'#eac483':'#89bcb258';g.lineWidth=radius>.9?3:1.5;
      g.beginPath();g.arc(c,c,r*radius,0,Math.PI*2);g.stroke();
    }
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36;
      const outer=r*.93,inner=r*(i%6===0?.868:.906);
      g.strokeStyle=i%6===0?'#f3d49e':'#d3b184';g.lineWidth=i%6===0?2:1;
      g.beginPath();g.moveTo(c+Math.cos(a)*inner,c+Math.sin(a)*inner);
      g.lineTo(c+Math.cos(a)*outer,c+Math.sin(a)*outer);g.stroke();
    }
    const islands=[
      {x:.48,y:.56,s:1.04,label:'凝露港',seed:0},
      {x:.52,y:.24,s:1.19,label:'沧阙岛',seed:1},
      {x:.76,y:.24,s:.86,label:'水晶宫岛',seed:4},
      {x:.34,y:.72,s:.90,label:'悬崖城堡岛',seed:5},
      {x:.75,y:.61,s:1.04,label:'亚特兰蒂斯',seed:2},
      {x:.24,y:.46,s:1.08,label:'四津岛',seed:3},
    ];
    g.setLineDash([7,8]);g.strokeStyle='#f1d594a0';g.lineWidth=2;
    for(const island of islands.slice(1)){
      g.beginPath();g.moveTo(w*.48,h*.56);
      g.quadraticCurveTo(w*(island.x+.055),h*.49,w*island.x,h*island.y);g.stroke();
    }
    g.setLineDash([]);
    for(const {x,y,s,label,seed} of islands){
      const cx=w*x,cy=h*y;
      g.beginPath();
      for(let i=0;i<22;i++){
        const a=i*Math.PI/11, d=1+.17*Math.sin(a*2.0+seed)+.11*Math.cos(a*5.0+seed*.77);
        g.lineTo(cx+Math.cos(a)*33*d*s,cy+Math.sin(a)*23*d*s);
      }
      g.closePath();g.fillStyle=seed===0?'#b3ad75':'#85aca0';g.fill();
      g.strokeStyle='#e8ce96';g.lineWidth=2;g.stroke();
      g.fillStyle='#fff2c8';g.beginPath();g.arc(cx,cy,4,0,Math.PI*2);g.fill();
      g.font=`700 22px ${SERIF}`;g.textAlign='center';
      g.shadowColor='#123542';g.shadowBlur=5;g.fillText(tx(label),cx,cy+47);g.shadowBlur=0;
    }
    g.fillStyle='#f9d58c';g.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, d=i%2?7:(i%4===0?32:21);
      g.lineTo(w*.259+Math.cos(a)*d,h*.309+Math.sin(a)*d);
    }
    g.closePath();g.fill();
    g.font=`700 25px ${SERIF}`;g.fillText(tx('北'),w*.26,h*.219);
  },512,512);
}

export function buildOuterChart(){
  const group=new T.Group();
  const materials:T.Material[]=[],textures:T.Texture[]=[];
  const steel=landmarkSlate,bronze=landmarkBronze;
  const wood=homeSurfaceMaterial('timber',0x684c35);
  const add=(parent:T.Group,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0)=>{
    const object=new T.Mesh(geometry,material);
    object.position.set(x,y,z);parent.add(object);object.castShadow=object.receiveShadow=true;
    return object;
  };
  for(const x of [-.98,.98]){
    add(group,new T.CylinderGeometry(.235,.275,.17,8),steel,x,.085);
    add(group,new T.BoxGeometry(.287,.102,.425),bronze,x,.197);
    add(group,new T.BoxGeometry(.213,1.202,.29),wood,x,.834);
    add(group,new T.BoxGeometry(.243,.075,.34),bronze,x,1.427);
    for(const side of [-1,1]){
      add(group,new T.BoxGeometry(.045,.89,.022),bronze,x,.825,side*.153);
    }
  }
  add(group,new T.BoxGeometry(2.025,.113,.267),wood,0,.327);
  const ring=new T.Group();
  ring.name='outer-chart-compass';
  ring.position.y=1.425;
  ring.rotation.x=.12;
  group.add(ring);
  add(ring,new T.CylinderGeometry(.901,.906,.172,72).rotateX(Math.PI/2),steel);
  const map=nauticalChart();
  const copperTrim=new T.MeshStandardMaterial({color:0x86c5bb,emissive:0x1c7870,emissiveIntensity:.22,roughness:.22,metalness:.16});
  const faceMaterial=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x688a8b,emissiveIntensity:.20,roughness:.49});
  materials.push(copperTrim,faceMaterial);textures.push(map);
  const circle=new T.CircleGeometry(.846,72);
  for(const side of [-1,1]){
    const face=add(ring,circle,faceMaterial,0,0,side*.092);
    face.rotation.y=side===1?0:Math.PI;face.castShadow=false;face.name='outer-chart-parchment';
    add(ring,new T.TorusGeometry(.874,.026,8,72),bronze,0,0,side*.099);
    add(ring,new T.TorusGeometry(.85,.012,6,72),copperTrim,0,0,side*.106);
  }
  add(ring,new T.TorusGeometry(.925,.031,8,84),bronze);
  const tickGeo=new T.BoxGeometry(.05,.039,.053);
  const studs=new T.InstancedMesh(tickGeo,bronze,24),pose=new T.Object3D();
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    pose.position.set(Math.cos(a)*.947,Math.sin(a)*.947,0);
    pose.rotation.z=a;pose.updateMatrix();studs.setMatrixAt(i,pose.matrix);
  }
  studs.computeBoundingSphere();ring.add(studs);
  for(const side of [-1,1]){
    add(group,new T.OctahedronGeometry(.103).scale(.85,1,.8),copperTrim,side*.978,1.472,.059);
  }
  add(group,new T.BoxGeometry(1.61,.348,.223),steel,0,2.514,.021);
  const label=tagTexture(T,(g,w,h)=>{
    g.fillStyle='#233f3a';g.fillRect(0,0,w,h);
    g.strokeStyle='#ccab71';g.lineWidth=4;g.strokeRect(6,6,w-12,h-12);
    g.fillStyle='#f2d69a';g.textAlign='center';g.textBaseline='middle';
    const title=tx('外海航图');
    fitFont(g,title,63,700,SERIF,w-56);
    g.fillText(title,w/2,h*.54);
  },384,112);
  textures.push(label);
  const title=new T.MeshStandardMaterial({map:label,roughness:.62});
  materials.push(title);
  for(const side of [-1,1]){
    const panel=add(group,new T.PlaneGeometry(1.56,.317),title,0,2.514,.021+side*.114);
    panel.rotation.y=side>0?0:Math.PI;panel.castShadow=false;
  }
  add(group,new T.OctahedronGeometry(.117).scale(.72,1.2,.75),copperTrim,0,2.736,.024);
  function dispose(){
    group.removeFromParent();
    const geometry=new Set<T.BufferGeometry>();
    group.traverse(o=>{if(o instanceof T.Mesh)geometry.add(o.geometry);if(o instanceof T.InstancedMesh)o.dispose();});
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  }
  return {group,dispose};
}
