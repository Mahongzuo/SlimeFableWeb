import {lamplight} from './lantern-light';
import * as T from 'three';
import {tx} from '../i18n/locale';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {landmarkBronze,landmarkSlate} from './plaza-art';
import {SERIF,fitFont,tagTexture} from './paper';

function illuminatedPages(){
  return tagTexture(T,(g,w,h)=>{
    g.fillStyle='#ead9ad';g.fillRect(0,0,w,h);
    const light=g.createLinearGradient(0,0,w,0);
    light.addColorStop(0,'#aa784a45');light.addColorStop(.13,'#fff5cc8a');
    light.addColorStop(.445,'#fff9dd7f');light.addColorStop(.5,'#66462c77');
    light.addColorStop(.56,'#fff6cf85');light.addColorStop(.94,'#fffade72');
    light.addColorStop(1,'#9c724a73');g.fillStyle=light;g.fillRect(0,0,w,h);
    const ink='#695c4d', gold='#ae792f', vermilion='#954a38';
    for(const x of [26,w/2+23]){
      g.strokeStyle=gold;g.lineWidth=3;g.strokeRect(x,23,w/2-50,h-46);
      g.lineWidth=1;g.strokeRect(x+8,31,w/2-66,h-62);
      g.fillStyle=gold;
      for(const u of [x+9,x+w/2-59])for(const v of [32,h-32]){
        g.save();g.translate(u,v);g.rotate(Math.PI/4);g.fillRect(-4,-4,8,8);g.restore();
      }
    }
    g.textAlign='center';g.textBaseline='middle';
    const lineWidth=w/2-84;
    const pageLine=(text:string,x:number,y:number,size:number,weight:number,ink:string)=>{
      g.fillStyle=ink;fitFont(g,text,size,weight,SERIF,lineWidth);g.fillText(text,x,y);
    };
    pageLine(tx('史莱姆史书'),w*.25,123,58,700,vermilion);
    pageLine(tx('历史上的今天'),w*.25,199,29,600,ink);
    const centerX=w*.25,centerY=h*.55;
    g.strokeStyle=gold;g.lineWidth=2;g.beginPath();
    g.moveTo(centerX-87,centerY);g.lineTo(centerX+87,centerY);g.stroke();
    for(let i=0;i<5;i++){
      const x=centerX+i*36-72;
      g.beginPath();g.arc(x,centerY,i===2?7:3,0,Math.PI*2);g.fillStyle=i===2?vermilion:gold;g.fill();
    }
    g.strokeStyle='#725b416c';
    [136,202,172,191,124].forEach((length,i)=>{
      g.beginPath();g.moveTo(centerX-length/2,342+i*19);g.lineTo(centerX+length/2,342+i*19);g.stroke();
    });
    const x=w*.75,y=h*.50;
    g.strokeStyle='#8a6e40';g.lineWidth=2;
    for(const radius of [78,106,128]){
      g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.stroke();
    }
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;g.beginPath();g.moveTo(x+Math.cos(a)*130,y+Math.sin(a)*130);
      g.lineTo(x+Math.cos(a)*(i%4===0?143:137),y+Math.sin(a)*(i%4===0?143:137));g.stroke();
    }
    g.strokeStyle=vermilion;g.beginPath();g.ellipse(x,y,111,43,-.65,0,Math.PI*2);g.stroke();
    g.strokeStyle='#4b6e60';g.beginPath();g.ellipse(x,y,111,41,.69,0,Math.PI*2);g.stroke();
    g.fillStyle=gold;g.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, r=i%2?11:41;
      g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);
    }
    g.closePath();g.fill();
    pageLine(tx('每日史事'),x,h*.85,26,600,vermilion);
  },768,512);
}

function spreadGeometry(){
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  const across=12, rows=10;
  for(const sign of [-1,1]){
    const base=positions.length/3;
    for(let y=0;y<=rows;y++){
      const v=y/rows,z=.324-v*.648;
      for(let x=0;x<=across;x++){
        const u=x/across, span=.494*u+.009;
        const height=.055+.041*u+.048*Math.sin(u*Math.PI)-.019*Math.cos(z*4.65)*u*u;
        positions.push(sign*span,height,z);
        uvs.push(.5+sign*(.008+.492*u),v);
        if(x===across||y===rows)continue;
        const a=base+y*(across+1)+x,b=a+across+1;
        if(sign>0)indices.push(a,a+1,b,a+1,b+1,b);else indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function buildHistoryLectern(){
  const group=new T.Group();
  const cream=homeSurfaceMaterial('stone',0xc7bda6),dark=landmarkSlate,metal=landmarkBronze;
  const leather=homeSurfaceMaterial('paint',0x794237);
  const add=(root:T.Group,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,name='')=>{
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh;
  };
  add(group,new T.CylinderGeometry(.437,.491,.125,12),dark,0,.0625,0);
  add(group,new T.CylinderGeometry(.414,.433,.039,12),metal,0,.143,0);
  add(group,new T.CylinderGeometry(.354,.407,.067,12),cream,0,.187,0);
  add(group,new T.CylinderGeometry(.169,.265,.690,8),cream,0,.565,0);
  add(group,new T.CylinderGeometry(.268,.210,.074,8),dark,0,.915,0);
  for(const side of [-1,1]){
    const brace=add(group,new T.BoxGeometry(.043,.585,.042),metal,side*.186,.624,0);
    brace.rotation.z=side*-.138;
  }
  const reading=new T.Group();
  reading.position.set(0,1.032,0);
  reading.rotation.x=.32;
  reading.scale.set(1.18,1,1.13);
  group.add(reading);
  add(reading,new T.BoxGeometry(1.083,.084,.782),dark,0,-.043,0);
  add(reading,new T.BoxGeometry(1.049,.039,.729),metal,0,.017,0);
  add(reading,new T.BoxGeometry(1.025,.035,.707),leather,0,.053,0);
  const pageEdge=new T.MeshStandardMaterial({color:0xb8a474,roughness:.77});
  for(const side of [-1,1]){
    const pages=add(reading,new T.BoxGeometry(.477,.067,.645),pageEdge,side*.256,.087,0);
    pages.rotation.z=side*.045;
  }
  const pulse={value:.065};
  const pageMaterial=new T.MeshStandardMaterial({map:illuminatedPages(),roughness:.82,side:T.DoubleSide});
  pageMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uPageLamp=lamplight;
    shader.uniforms.uHistoryBookPulse=pulse;
    shader.fragmentShader='uniform float uPageLamp,uHistoryBookPulse;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,.65,.27)*uPageLamp;
      vec2 bookUv=vMapUv;
      vec2 edge = min(fract(vec2(bookUv.x*2.,bookUv.y)),1.-fract(vec2(bookUv.x*2.,bookUv.y)));
      float gild = 1.-smoothstep(.004,.027,abs(min(edge.x,edge.y)-.061));
      totalEmissiveRadiance += vec3(.95,.64,.27)*uHistoryBookPulse*gild;`);
  };
  pageMaterial.customProgramCacheKey=()=> 'history-book-gilded-lines';
  add(reading,spreadGeometry(),pageMaterial,0,.069,0,'history-book-pages');
  const ribbon=add(reading,new T.BoxGeometry(.055,.012,.211),leather,.071,.107,.267);
  ribbon.rotation.y=-.19;
  // A suspended dew drop echoes the dial. The centre stays open below
  // the pendant so the page spread remains readable at walking height.
  const seal=new T.Group();
  seal.name='history-dew-seal';
  seal.userData.walkThrough=true;
  group.add(seal);
  const gilt=new T.MeshStandardMaterial({color:0xffce74,metalness:.42,roughness:.31,
    emissive:0xeaa249,emissiveIntensity:.46});
  const jade=new T.MeshStandardMaterial({color:0x47d8cc,roughness:.21,metalness:.12,
    emissive:0x10bfb4,emissiveIntensity:.56});
  add(seal,new T.TorusGeometry(.39,.018,7,64),gilt,0,0,0);
  const drop=new T.LatheGeometry([[0,-.21],[.081,-.19],[.135,-.13],[.146,-.058],
    [.127,.012],[.071,.104],[.027,.192],[0,.269]].map(([x,y])=>new T.Vector2(x,y)),12);
  add(seal,drop,jade,0,0,0);
  const spark=new T.OctahedronGeometry(1);
  for(const side of [-1,1])add(seal,spark,gilt,side*.49,0,0).scale.set(.043,.084,.043);
  add(seal,spark,gilt,0,.496,0).scale.set(.048,.09,.048);
  seal.position.y=2.05;
  const reduceMotion=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {group,update(t:number){
    seal.position.y=2.05+(reduceMotion ? 0 : .042*Math.sin(t*1.35));
    pulse.value=reduceMotion ? .065 : .065+.031*Math.sin(t*1.65);
  }};
}
