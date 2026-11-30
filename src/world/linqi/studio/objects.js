import * as T from 'three';
import {batch,buildCabin,randFrom} from './model.js';
import {items,waterAnimal} from './catalog.js';
import {resolveCabinLayout} from './cabin-layout.js';
import {bridgeFit} from './bridge-fit.js';
import {traversalAnchor,isTraversable} from './traversal-shapes.js';
import {buildArchitecture,buildPlant,buildDecor} from './asset-models.js';
import {buildCreature} from './creatures.js';
const color=hex=>new T.Color(hex);
function beam(parts,shade,a,b,width,height=width,surface='wood') {
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],flat=Math.hypot(dx,dz);
  parts.box(shade,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(flat,dy),height,width,
    {surface,ry:-Math.atan2(dz,dx),rz:Math.atan2(dy,flat)});
}
function rock(parts,shade,x,y,z,w,h,d,a=0,surface='basic') {
  parts.put('rock',surface,shade,x,y,z,w,h,d,0,a);
}

function tree(parts,type,x,z,y,h,random,season) {
  const winter=season==='winter';
  const fall=season==='autumn';
  if(type==='pine') {
    parts.put('trunk','bark','#6f5741',x,y+h*.39,z,h*.038,h*.78,h*.038,0,random()*6);
    const shade=fall ? '#57724b' : '#477653';
    for (let i=0;i<6;i++) {
      const t=i/5, r=h*(.215-t*.165);
      parts.put('fir','fir',color(shade).lerp(color('#83a665'),t*.58).multiplyScalar(.88+random()*.2),
        x+i*.014,y+h*(.30+t*.62),z,r,h*(.30-t*.087),r,0,i*.61);
      for(let j=0;j<5;j++){
        const angle=i*.61+j*Math.PI*2/5, reach=r*.58;
        parts.put('fir','fir',winter && j===0?'#c7d7c5':shade,
          x+Math.cos(angle)*reach,y+h*(.26+t*.62),z+Math.sin(angle)*reach,
          r*.47,h*(.16-t*.075),r*.47,0,angle);
      }
      if(winter && i%2===0) parts.put('fir','fir','#d5e1d3',x+i*.014,y+h*(.34+t*.62),z,r*.76,h*(.27-t*.08),r*.76,0,i*.61);
    }
    return;
  }
  const willow=type==='willow';
  const leaf=winter ? ['#abbcb2','#c8d6c6','#8da99c'] : willow ? ['#718851','#8fa256','#a0b166'] :
    type==='sakura' ? ['#b77a85','#d799a2','#e4b1ab'] : fall ? ['#b07b46','#bb904f','#d1a65e'] : ['#688e56','#86a263','#9aab65'];
  parts.put('trunk','bark','#745b43',x,y+h*.39,z,h*.048,h*.78,h*.048,0,.3,.07);
  const clusters=willow ? 12 : 8;
  for(let i=0;i<clusters;i++){
    const a=i*2.399+random()*.32,r=(i===0 ? .025 : .12+random()*.17)*h;
    const xx=x+Math.cos(a)*r, zz=z+Math.sin(a)*r, yy=y+h*(.72+random()*.22);
    if(i<6) beam(parts,'#6d563f',[x,y+h*.46,z],[xx,yy,zz],h*.036,h*.038,'basic');
    const s=h*(.134+random()*.072);
    rock(parts,leaf[i%leaf.length],xx,yy,zz,s,s*(willow ? 1.45 : .98),s,a);
    for(let j=0;j<4;j++){
      const angle=a+j*Math.PI*.5, tipX=xx+Math.cos(angle)*s*.76, tipZ=zz+Math.sin(angle)*s*.76;
      if(willow){
        const drop=h*(.19+.08*Math.sin(angle));
        beam(parts,leaf[i%3],[tipX,yy,tipZ],[tipX+s*.12,yy-drop,tipZ],h*.009,h*.009,'basic');
        for(let k=1;k<=3;k++)rock(parts,leaf[(i+j+k)%3],tipX+s*.12*k/3,yy-drop*k/3,tipZ,s*.14,s*.38,s*.12,angle);
      }else{
        if(type==='sakura')for(let petal=0;petal<5;petal++){
          const t=petal*Math.PI*.4;
          parts.put('leaf','foliage',winter?'#dbe3d8':'#f3cdca',tipX+Math.sin(t)*s*.14,yy+s*.56,tipZ+Math.cos(t)*s*.14,s*.093,s*.062,s*.16,.18,t);
        }
        rock(parts,leaf[(i+j)%3],tipX,yy+s*.31,tipZ,s*.48,s*.45,s*.48,angle);
      }
    }
    if(willow && i>3) rock(parts,leaf[(i+1)%leaf.length],xx,yy-h*.19,zz,s*.53,s*1.29,s*.58,a);
  }
}
function camp(parts,x,y,z,s,random) {
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    rock(parts,i%3 ? '#a8a08c':'#838774',x+Math.cos(a)*s*.43,y+s*.08,z+Math.sin(a)*s*.43,s*.16,s*.12,s*.14,a);
  }
  for(let i=0;i<12;i++){
    const angle=i*2.399,r=s*(.13+.13*random());
    rock(parts,i%3?'#a85133':'#e8a05c',x+Math.cos(angle)*r,y+s*.06,z+Math.sin(angle)*r,s*.065,s*.035,s*.047,angle);
  }
  parts.put('disc','basic','#4b4433',x,y+.027,z,s*.37,.03,s*.37);
  for(let i=0;i<4;i++) parts.box('#745035',x+(i-1.5)*s*.11,y+s*.07,z,s*.54,s*.093,s*.091,{surface:'wood',ry:i%2?.73:-.66});
  for(let i=0;i<7;i++){
    const a=i*2.399,r=random()*s*.14;
    parts.put('flame','flame',i%2 ? '#ffab35':'#ffe29a',x+Math.cos(a)*r,y+s*(.22+random()*.10),z+Math.sin(a)*r,s*.079,s*(.15+random()*.11),s*.073,.11,a,.17,false);
  }
}

function tileRoof(kit,group,parts,w,d,top,rise,hip,shade,tile,trim) {
  const pos=[],tint=[],indices=[],columns=24,rows=10;
  const w0=hip ? .23 : w*.32, d0=.025, w1=w/2+.59,d1=d/2+.58;
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
  const sample=(side,s,t)=>{
    const a=corners[side], b=corners[(side+1)%4];
    const x=T.MathUtils.lerp(a[0],b[0],s)*T.MathUtils.lerp(w0,w1,t);
    const z=T.MathUtils.lerp(a[1],b[1],s)*T.MathUtils.lerp(d0,d1,t);
    const y=top+rise*Math.pow(1-t,1.48)+.13*t**7+.28*Math.abs(s*2-1)**4*t**4;
    return [x,y,z];
  };
  const random=randFrom('terracotta-roof');
  for(let side=0;side<4;side++){
    const start=pos.length/3;
    for(let row=0;row<=rows;row++) for(let i=0;i<=columns;i++){
      const s=i/columns,t=row/rows;
      pos.push(...sample(side,s,t));
      const c=color(shade).lerp(color(tile),.13+random()*.36);
      tint.push(c.r,c.g,c.b);
      if(i===columns||row===rows) continue;
      const a=start+row*(columns+1)+i,b=a+columns+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
    const channels=Math.ceil((side%2===0 ? d : w)/.28);
    for(let i=0;i<=channels;i++) {
      const s=i/channels;
      for(let j=0;j<5;j++){
        const a=sample(side,s,j/5),b=sample(side,s,(j+1)/5);
        a[1]+=.035;b[1]+=.035;
        beam(parts,i%5===0?shade:tile,a,b,.051,.041,'clay');
      }
    }
    for(let i=0;i<12;i++){
      const a=sample(side,i/12,1),b=sample(side,(i+1)/12,1);
      a[1]-=.035;b[1]-=.035;
      beam(parts,trim,a,b,.12,.115,'wood');
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mat=kit.surfaceMaterial?.('clay','roof',true)??new T.MeshStandardMaterial({vertexColors:true,roughness:.79,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,mat);
  mesh.userData.owned=true;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  parts.box(tile,0,top+rise+.054,0,w0*2+.3,.10,.14,{surface:'clay'});
  for(const x of [-w0,w0]) parts.box(tile,x,top+rise+.123,0,.20,.08,.13,{rz:x<0?.39:-.39,surface:'clay'});
}

function windowFrame(parts,x,y,z,w,h,trim,a=0) {
  const c=Math.cos(a),s=Math.sin(a);
  const box=(shade,dx,dy,dz,ww,hh,dd,surface)=>parts.box(shade,x+c*dx+s*dz,y+dy,z-s*dx+c*dz,ww,hh,dd,{surface,ry:a});
  box(trim,0,0,0,w+.16,h+.16,.11,'wood');
  box('#ffe0a6',0,0,.062,w,h,.04,'window');
  for(const offset of [-w*.24,0,w*.24]) box(trim,offset,0,.092,.042,h,.043,'wood');
  box(trim,0,0,.096,w,.051,.04,'wood');
  box('#b9a07b',0,-h*.5-.067,.074,w+.24,.078,.15,'wood');
}
function oriental(kit,o) {
  const group=new T.Group(),parts=batch(kit),{w,d}=o;
  const pavilion=o.type==='pavilion', y=pavilion ? 2.63 : 2.75;
  const plaster='#e4dbbc', red='#804d3b', timber='#64483c';
  parts.box('#a49c82',0,.16,0,w+.31,.30,d+.30,{surface:'stone'});
  parts.box('#cac1a2',0,.305,0,w+.38,.11,d+.37,{surface:'stone'});
  if(!pavilion) parts.box(plaster,0,(y+.31)/2,0,w,y-.31,d,{surface:'plaster'});
  for(const x of [-w/2+.11,w/2-.11]) for(const z of [-d/2+.12,d/2-.12]){
    parts.box('#9d9881',x,.425,z,.33,.17,.32);
    parts.box(red,x,1.51,z,.19,2.18,.19,{surface:'wood'});
  }
  for(const z of [-d/2,d/2]){
    parts.box(timber,0,y-.21,z,w+.2,.20,.17,{surface:'wood'});
    for(const x of [-w*.33,w*.33]){
      if(pavilion) {
        parts.box('#9f7350',x,.62,z-.05,w*.21,.14,.28,{surface:'wood'});
        parts.box(red,x,.89,z,w*.21,.08,.09,{surface:'wood'});
      } else windowFrame(parts,x,1.48,z+Math.sign(z)*.055,w*.19,.78,timber,z<0?Math.PI:0);
      parts.box('#e4a369',x,y-.46,z+Math.sign(z)*.14,.17,.25,.17,{surface:'window'});
      parts.box(red,x,y-.31,z+Math.sign(z)*.14,.20,.052,.21,{surface:'wood'});
    }
  }
  for(const x of [-w/2,w/2]) {
    parts.box(red,x,y-.21,0,.16,.19,d+.12,{surface:'wood'});
    if(!pavilion){
      windowFrame(parts,x+Math.sign(x)*.055,1.53,0,d*.32,.84,timber,Math.sign(x)*Math.PI/2);
      for(let i=0;i<3;i++){
        const h=.18+i*.20,dw=d*(.86-i*.235);
        parts.box(plaster,x,y-.06+h/2,0,.18,h+.1,dw,{surface:'plaster'});
        parts.box('#50635b',x,y+h,dw*.001,.27,.085,dw+.11,{surface:'clay'});
      }
    }
  }
  if(!pavilion) {
    parts.box(timber,0,1.2,d/2+.065,w*.26,1.81,.15,{surface:'wood'});
    parts.box('#996849',0,1.22,d/2+.152,w*.215,1.65,.09,{surface:'wood'});
    for(const x of [-w*.055,w*.055]) parts.box('#cfb17a',x,1.32,d/2+.213,.042,.12,.045,{surface:'metal'});
  }
  for(let i=0;i<3;i++) parts.box('#aea78c',0,.28-i*.087,d/2+.23+i*.19,Math.min(w*.54,1.8),.15,.30);
  tileRoof(kit,group,parts,w,d,y,pavilion?1.06:1.23,pavilion,pavilion?'#3c6c62':'#354b4c',pavilion?'#648877':'#60756b',timber);
  return parts.finish(group);
}

function tudor(kit,o) {
  const group=new T.Group(),parts=batch(kit),{w,d}=o;
  const wall=2.65,rise=w*.42,trim='#533d35',plaster='#e2c79b',roof='#9e6351';
  parts.box('#a39882',0,.21,0,w+.12,.38,d+.12,{surface:'stone'});
  parts.box(plaster,0,1.45,0,w,2.42,d,{surface:'plaster'});
  const top=wall+rise;
  for(let i=0;i<Math.ceil(rise/.12);i++){
    const y=wall+(i+.5)*.12;
    const span=Math.max(.035,w*(top-y)/rise);
    parts.box(plaster,0,y,0,span,.125,d,{surface:'plaster'});
  }
  for(const side of [-1,1]){
    const angle=-side*Math.atan2(rise,w/2), x=side*(w/4+.16), y=top-rise*.5-.12, length=(w/2+.64)/Math.cos(angle);
    parts.box(roof,x,y,0,length,.15,d+.67,{rz:angle,surface:'clay'});
    for(let i=0;i<Math.ceil((d+.62)/.21);i++){
      const z=-d/2-.31+i*.21;
      parts.box(i%3===0?'#b98060':'#a76c54',x,y+.088,z,length,.039,.154,{rz:angle,surface:'clay'});
    }
    for(const z of [-d/2-.35,d/2+.35]) parts.box(trim,x,y-.02,z,length+.05,.192,.11,{rz:angle,surface:'wood'});
    for(const z of [-d/2-.038,d/2+.038]){
      for(const bx of [-w*.47,0,w*.47]) parts.box(trim,bx,1.46,z,.128,2.38,.105,{surface:'wood'});
      for(const by of [.49,1.96,2.62]) parts.box(trim,0,by,z,w+.095,.12,.103,{surface:'wood'});
      beam(parts,trim,[0,2.7,z],[side*w*.43,1.53,z],.086,.11);
    }
    const sx=side*(w/2+.049);
    for(const zz of [-d*.46,0,d*.46]) parts.box(trim,sx,1.45,zz,.105,2.41,.129,{surface:'wood'});
    parts.box(trim,sx,2.2,0,.105,.13,d+.12,{surface:'wood'});
    windowFrame(parts,sx+side*.06,1.49,-d*.22,Math.min(d*.29,1.03),.78,trim,side*Math.PI/2);
  }
  parts.box('#b27d60',0,top+.061,0,.16,.10,d+.72,{surface:'metal'});
  windowFrame(parts,-w*.247,1.49,d/2+.10,Math.min(w*.23,1.03),.76,trim);
  windowFrame(parts,0,wall+rise*.34,d/2+.08,.55,.58,trim);
  parts.box(trim,w*.235,1.15,d/2+.105,.92,1.79,.16,{surface:'wood'});
  parts.box('#947057',w*.235,1.14,d/2+.201,.70,1.60,.066,{surface:'wood'});
  parts.box('#b6aa88',w*.235,.26,d/2+.27,1.17,.18,.56);
  const cx=-w*.28,cy=top-rise*.55;
  parts.box('#97897b',cx,cy+.34,-d*.20,.39,1.52,.47);
  for(let i=0;i<8;i++) parts.box(i%2?'#a39785':'#857968',cx,cy-.31+i*.19,-d*.20,.405,.16,.48);
  parts.box('#b6a995',cx,cy+1.1,-d*.20,.48,.105,.56);
  return parts.finish(group);
}

function tower(kit,o) {
  const parts=batch(kit),{w,d}=o;
  const h=3.8+Math.min(w,d)*.17, rx=w*.5, rz=d*.5;
  const stones=['#aaa79a','#a09d8e','#b8b1a0','#969484','#bdb5a4'];
  parts.put('disc','stone','#9e9b8d',0,.22,0,rx*1.07,.40,rz*1.07);
  parts.put('disc','stone','#a9a496',0,h/2,0,rx,h,rz);
  for(let row=0;row<15;row++){
    const n=24;
    for(let i=0;i<n;i++){
      const a=(i+row%2*.5)/n*Math.PI*2;
      const x=Math.sin(a)*rx*.98,z=Math.cos(a)*rz*.98,y=.33+row*(h-.44)/15;
      parts.box(stones[(row*7+i*11)%stones.length],x,y,z,Math.min(rx,rz)*.27,.204,.16,{ry:a,surface:'stone'});
    }
  }
  parts.put('disc','basic','#b7af9b',0,h-.11,0,rx*1.1,.19,rz*1.10);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    parts.box(stones[i%5],Math.sin(a)*rx,h+.095,Math.cos(a)*rz,.32,.34,.32,{ry:a});
  }
  parts.put('trunk','metal','#596b78',0,h+.73,0,rx*.97,1.56,rz*.97);
  parts.put('trunk','metal','#657d88',0,h+1.69,0,rx*.60,1.45,rz*.60);
  parts.put('trunk','metal','#657d88',0,h+2.35,0,rx*.37,.93,rz*.37);
  parts.put('trunk','metal','#a5926e',0,h+2.89,0,.052,.42,.052);
  for(const [x,z,a] of [[0,rz,0],[rx,0,Math.PI/2],[0,-rz,Math.PI],[-rx,0,-Math.PI/2]]) windowFrame(parts,x,2.66,z,.35,.85,'#635c50',a);
  parts.box('#6d5a48',0,1.13,rz+.05,.81,1.57,.25,{surface:'wood'});
  parts.box('#aa8967',0,1.10,rz+.185,.61,1.4,.067,{surface:'wood'});
  parts.box('#bdb4a0',0,.27,rz+.29,.93,.16,.49);
  return parts.finish(new T.Group());
}

export function objectHeight(field,o){
  if(isTraversable(o.type))return traversalAnchor(field,o);
  const def=items[o.type];
  if(def.form==='bridge')return bridgeFit(field,o).base;
  if(waterAnimal(o)||def.form==='lily')
    return (field.waterAt?.(o.x,o.z)??field.level)+(waterAnimal(o)?.043:0);
  return field.height(o.x,o.z);
}
export function buildObject(kit,o,world,field,layout) {
  const def=items[o.type], y=objectHeight(field,o);
  let group;
  if(o.type==='jiangnan'||o.type==='pavilion') group=oriental(kit,o);
  else if(o.type==='tudor') group=tudor(kit,o);
  else if(o.type==='tower') group=tower(kit,o);
  else if(def.category==='house'&&!['cedar','alpine','shed'].includes(o.type))group=buildArchitecture(kit,o,def);
  else if(def.category==='house') {
    const c=Math.cos(o.a), s=Math.sin(o.a);
    if(o.type==='cedar')layout??=resolveCabinLayout(o,world,field);
    group=buildCabin(kit,{roof:o.type==='cedar'?'gable':o.type,width:o.w,depth:o.d,seed:world.seed+'-'+o.id,wood:o.wood??'cedar',
      layout,
      season:world.season,deck:o.deck!==false,chimney:o.chimney!==false,
      groundHeight:(x,z)=>field.height(o.x+x*c+z*s,o.z-x*s+z*c)-y});
  } else if(def.category==='animal')group=buildCreature(kit,o,def);
  else if(def.category==='plant'&&!['pine','sakura','willow'].includes(o.type))group=buildPlant(kit,o,def,world.season);
  else if(def.category==='decor'&&!['fire','rock','lantern'].includes(o.type))group=buildDecor(kit,o,def);
  else {
    const parts=batch(kit),s=o.w,random=randFrom(world.seed+'-'+o.id);
    if(o.type==='fire') camp(parts,0,0,0,s,random);
    else if(o.type==='rock') {
      rock(parts,'#9d9c87',0,s*.28,0,s*.62,s*.53,s*.61,.71,'stone');
      rock(parts,'#b1ac96',s*.32,s*.14,s*.27,s*.37,s*.32,s*.31,1.35,'stone');
      rock(parts,'#788e5e',-.04,s*.64,.02,s*.49,s*.08,s*.37,1.1);
    } else if(o.type==='lantern') {
      parts.put('disc','stone','#a19d86',0,.085*s,0,s*.35,.17*s,s*.35);
      parts.box('#a8a38a',0,s*.43,0,s*.21,s*.66,s*.21,{surface:'stone'});
      parts.box('#8f8d7b',0,s*.78,0,s*.51,s*.14,s*.51,{surface:'stone'});
      for(const side of [-1,1])for(const end of [-1,1]){
        parts.box('#747d71',side*s*.153,s*.986,end*s*.153,s*.034,s*.31,s*.034,{surface:'stone'});
      }
      parts.box('#989c8e',0,s*1.13,0,s*.42,s*.075,s*.42,{surface:'stone'});
      parts.box('#f6d490',0,s*.98,0,s*.30,s*.27,s*.30,{surface:'window'});
      parts.put('trunk','stone','#8d927e',0,s*1.22,0,s*.37,s*.18,s*.37,0,Math.PI*.25);
      parts.put('rock','stone','#a4aa91',0,s*1.36,0,s*.10,s*.095,s*.10);
    } else tree(parts,o.type,0,0,0,s*2.29,random,world.season);
    group=parts.finish(new T.Group());
  }
  if(def.category==='plant'){
    // Bend around the planting point. Vary phase by position so a grove moves in waves.
    const phase=o.x*.48+o.z*.32+(Number(o.id)||0)*.39;
    const stiffness=['cactus','fungus'].includes(def.form)?.14:def.form==='column'?.55:1;
    const crowns=group.children.filter(m=>m.isInstancedMesh&&[kit.geometry.rock,kit.geometry.fir,kit.geometry.leaf,kit.geometry.oval].includes(m.geometry));
    group.userData.windPose=time=>{
      const gust=Math.sin(time*1.36+phase)*.019+Math.sin(time*2.15+phase*.61)*.008;
      group.rotation.z=gust*stiffness;
      group.rotation.x=Math.sin(time*.97+phase)*.010*stiffness;
      for(const crown of crowns)crown.rotation.z=Math.sin(time*2.24+phase+.6)*.009*stiffness;
    };
  }

  group.userData.object=o;
  if(layout)group.userData.cabinLayout=layout;
  return group;
}
