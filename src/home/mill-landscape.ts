import {activeAnimal} from './ecology/seasons';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {riverStone,Palette,daisy} from './island-art';
import * as T from 'three';
import type {Box,Vec} from '../slime/types';
import type {FluidVolume} from '../slime/world';
import type {PlacedProp} from '../life/state';
import type {MillDrive} from '../life/terrace-mill';
import {rng} from '../templates/random';
import {SEA_LEVEL} from './layout';
import {millWater} from './mill-water';
import type {HomeRenderPipeline} from './render/pipeline';
import {playCue} from '../audio/effects';

type Section=[x:number,y:number,z:number,halfWidth:number];
export const wheelCentre:Vec=[-99.86,5.78,-6.25];
export const bridgeCentre:Vec=[-104.1,4.88,-7.48];
// The wheel's local +Z points east and slightly north. Each strip is ordered downstream.
const race:Section[]=[
  [-94.84,8.21,-7.4,.20],[-95.16,7.94,-7.28,.57],[-95.65,7.91,-7.18,.88],
  [-96.2,7.89,-7.16,.82],[-96.68,7.86,-7.08,.32],
  [-98.38,7.71,-5.92,.24],[-100.12,7.58,-6.31,.24],
  [-100.35,7.45,-6.36,.23],[-100.57,7.11,-6.41,.24],[-100.68,6.73,-6.44,.27],
];
const brook:Section[]=[
  [-98.03,4.67,-5.85,.21],[-98.48,4.65,-5.94,.51],[-99.86,4.63,-6.25,.54],
  [-101.26,4.61,-6.58,.55],[-102.23,4.58,-7.15,.64],[-103.35,4.56,-7.48,.73],
  [-104.85,4.54,-7.48,.73],[-105.7,4.53,-7.36,.63],[-106,4.52,-7.33,.55],
];
const cascade:Section[]=[
  brook[brook.length-1],[-107.15,4.48,-7.17,.55],[-108.1,4.42,-7.08,.71],
  [-109.34,4.29,-7.37,.60],[-109.82,3.82,-7.49,.69],[-110.78,3.64,-7.74,.74],
  [-111.1,3.44,-7.83,.67],[-111.51,2.57,-7.87,.83],[-112.52,2.35,-7.96,.88],
  [-112.83,2.18,-7.98,.77],[-113.22,1.41,-8.01,.91],[-114.5,1.23,-8.05,.84],
  [-115.35,1.11,-8.08,.74],[-115.73,.84,-8.08,.76],[-116.22,SEA_LEVEL-.32,-8.08,1.01],
];

function channel(points:Section[],mat:T.Material,name:string,start=0,impacts:number[]=[]){
  const positions:number[]=[],uv:number[]=[],index:number[]=[];
  let distance=start;
  points.forEach(([x,y,z,r],i)=>{
    if(i){
      const [a,b,c]=points[i-1],j=i*2;
      // Compress travel time on the drops, stretching the same ripples into rivulets.
      distance+=Math.hypot(x-a,(y-b)*.38,z-c);
      index.push(j-2,j,j-1,j-1,j,j+1);
    }
    for(const side of [-1,1]){
      positions.push(x,y,z+r*side);
      uv.push((side+1)*.5,distance);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(mat instanceof T.ShaderMaterial){
    const spray=points.flatMap((_,i)=>impacts.includes(i)?[1,1]:[0,0]);
    geo.setAttribute('impact',new T.Float32BufferAttribute(spray,1));
  }
  geo.setIndex(index);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);mesh.name=name;
  return {mesh,end:distance};
}

/** World-space scenery. Repeated timber, rocks, leaves and flowers are batched by shape. */
export function millLandscape(farm:T.Object3D,mill:T.Object3D,pipeline?:HomeRenderPipeline){
  const group=new T.Group();group.name='terrace-mill';farm.add(group);
  const shore=new T.Group();group.add(shore);
  const boxes:Box[]=[],shoreBoxes:Box[]=[],fluids:FluidVolume[]=[],footprints:PlacedProp[]=[];
  const water=millWater(pipeline);
  const source=channel(race.slice(0,6),water.mat,'mill-source',0,[1]);
  const spill=channel(race.slice(5),water.mat,'mill-flume-water',source.end,[4]).mesh;
  const creek=channel(brook,water.mat,'mill-brook',0,[2,3]);
  const falls=channel(cascade,water.mat,'mill-falls',creek.end,[4,7,10,14]).mesh;
  for(const surface of [source.mesh,spill,creek.mesh,falls])water.bind(surface);
  group.add(source.mesh,spill,creek.mesh);
  shore.add(falls,channel(cascade.map(([x,y,z,r])=>[x,y-.155,z,r]),
    homeSurfaceMaterial('stone',0x48544b,{mapping:'box',side:T.DoubleSide,weather:false}),'mill-bed').mesh);
  const dice=rng('terrace-spring').next;
  const transform=new T.Object3D(),stone=riverStone(2),outcrop=riverStone(4,true),cube=new T.BoxGeometry(),leaf=new T.SphereGeometry(1,10,7);
  const oak=0x84482b,cedar=0xbf7840;
  const batches=new Map<T.Object3D,Map<T.BufferGeometry,[T.Matrix4,T.Color][]>>();
  function piece(geo:T.BufferGeometry,c:number,pos:Vec,size:Vec,rot:Vec=[0,0,0],parent=group){
    transform.position.fromArray(pos);transform.scale.fromArray(size);transform.rotation.set(...rot);transform.updateMatrix();
    if(!batches.has(parent))batches.set(parent,new Map());
    const batch=batches.get(parent)!;
    if(!batch.has(geo))batch.set(geo,[]);
    batch.get(geo)!.push([transform.matrix.clone(),new T.Color(c)]);
  }
  function solid(name:string,[x,y,z]:Vec,[w,h,d]:Vec){
    boxes.push({name:'mill-'+name,min:[x-w/2,y-h/2,z-d/2],max:[x+w/2,y+h/2,z+d/2],camera:true});
  }
  function reserve(name:string,x:number,z:number,width:number,depth:number){
    footprints.push({id:'native-mill-'+name,itemId:'build-moon-gate',x,y:4.4,z,yaw:0,scale:1,nativeFootprint:{width,depth,name:'溪涧水磨坊'}});
  }
  reserve('spring',-95.98,-7.27,3.4,3.65);
  reserve('race',-98.26,-6.03,2.28,1.65);
  reserve('brook',-103.62,-7.32,4.76,2.55);
  // Follow the visible surface in narrow slices. The bridge collision remains above
  // the shallow water, and the coastal bed retires when the west lot is purchased.
  for(const points of [brook,cascade])for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(Math.max(a[0]-b[0],a[1]-b[1])/.24);
    for(let j=0;j<n;j++){
      const [x,y,z,r]=a.map((v,k)=>v+(b[k]-v)*(j+.5)/n),w=(a[0]-b[0])/(2*n);
      if(points===brook)fluids.push({min:[x-w,z-r],max:[x+w,z+r],level:y,sink:.14});
      else if(y>SEA_LEVEL)shoreBoxes.push({name:'mill-streambed',min:[x-w,y-1.92,z-r-.21],max:[x+w,y-.12,z+r+.21],camera:false});
    }
  }
  const sprig=new Palette();
  for(let j=0;j<9;j++)sprig.leaf([0,.024,0],j*2.4,.18+.103*Math.cos(j),.1*Math.cos(j*3.1),.056,.095,0xffffff,false,true);
  const fern=sprig.geometry(),floret=daisy(7);
  const stones=[0x8c9794,0xa89980,0x636e68,0x809180,0x788282];
  const [bx,by,bz]=bridgeCentre,deckHalfWidth=.81;
  function rock(pos:Vec,size:Vec,parent=group){
    const geo=size[1]>.58?outcrop:stone;
    piece(geo,stones[Math.floor(dice()*stones.length)],pos,size,[dice()*.28,dice()*2,dice()*.21],parent);
    return geo;
  }
  function bankRock(pos:Vec,size:Vec,parent:T.Group){
    const geo=rock(pos,size,parent);
    const bankBoxes=parent===shore?shoreBoxes:boxes;
    // Fit the shoulder and crown to the same tilted instance that piece() just placed.
    // A single full-height box would leave square ledges over the water and bridge.
    const vertices=geo.getAttribute('position'),point=new T.Vector3();
    const base=new T.Box3(),cap=new T.Box3();
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(transform.matrix);
      base.expandByPoint(point);
      if(point.y>=pos[1]+size[1]*.56)cap.expandByPoint(point);
    }
    const shoulder=pos[1]+size[1]*.6;
    for(const part of [base,cap]){
      const {min,max}=part;
      // The bridge treads already provide support directly above the buried stones.
      const x0=pos[0]<bx?min.x-.01:Math.max(min.x-.01,bx+deckHalfWidth);
      const x1=pos[0]<bx?Math.min(max.x+.01,bx-deckHalfWidth):max.x+.01;
      if(x1>x0)bankBoxes.push({name:'mill-bank-rock',camera:false,
        min:[x0,base.min.y,min.z-.01],
        max:[x1,(part===base?shoulder:max.y)+.018,max.z+.01]});
    }
  }
  // The head pond is a spring in a mossy outcrop. Only its lip feeds the wooden launder.
  for(let i=0;i<13;i++){
    const a=i*Math.PI*2/13,dx=Math.cos(a),dz=Math.sin(a);
    const x=-95.73+1.13*dx,z=-7.21+1.07*dz;
    const mouth=dx<-.79&&Math.abs(dz)<.47;
    const h=mouth?3.25:3.67+dice()*.31+Math.max(0,dx)*.89;
    rock([x,4.32+h*.42,z],[.71,h*.62,.66]);
    rock([x+dx*.19,4.95,z+dz*.22],[.77,.95,.71]);
    rock([x+dx*.12,4.32+h*.57,z+dz*.19],[.68,.74,.63]);
    rock([x,4.32+h-.38,z],[.53,.63,.56]);
    if(!mouth){
      // Draping leaves soften the spring lip without touching the stream.
      for(let k=0;k<6;k++){
        const b=a+.19*Math.sin(k*2.4),tail=.38+.22*Math.cos(i*4+k);
        piece(fern,k%2?0x486632:0x77a74a,[x+.493*Math.cos(b),4.32+h-.18*k,z+.493*Math.sin(b)],
          [.92,.95,.65+tail*.55],[.23*k,-b,k*.25]);
      }
      piece(leaf,0x54763e,[x,4.32+h+.077,z],[.45,.158,.48],[0,a,.14]);
      for(let j=0;j<5;j++){
        const theta=a+dice()-.5;
        piece(leaf,j%2?0x668838:0x7da648,[x+dx*.3,4.32+h+.15,z+dz*.3],[.32,.036,.078],[0,-theta,.7*dice()-.42]);
      }
    }
    solid('outcrop',[x,4.36+h*.47,z],[.89,h*.94,.91]);
  }
  rock([-95.81,5.45,-7.21],[1.55,2.28,1.43]);
  solid('spring',[-95.82,6.11,-7.2],[1.85,3.51,1.85]);
  for(let i=0;i<6;i++){
    const x=-95.25+dice()*1.44,z=-8.42-dice()*.58,h=4+dice()*2.8;
    piece(cube,0x698849,[x,4.34+h*.5,z],[.063,h,.063],[0,i,0]);
    for(let j=0;j<11;j++){
      const a=j*2.39;
      const length=.24+dice()*.29;
      for(const offset of [-.46,0,.46])piece(leaf,j%2?0x557746:0x729751,
        [x+length*.91*Math.cos(a+offset),4.32+h-j*.17,z+length*.91*Math.sin(a+offset)],
        [length,.033,.075],[0,-a-offset,dice()*.45-.3]);
    }
  }
  // Rotate each beam from its two endpoints, including the downhill pitch.
  function beam(a:Vec,b:Vec,w:number,h:number,col:number){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid=new T.Vector3(...a).addScaledVector(v,.5);
    const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),v.clone().normalize()));
    piece(cube,col,mid.toArray(),[v.length(),h,w],[e.x,e.y,e.z]);
  }
  for(const i of [4,5]){
    const [x,y,z,r]=race[i],[xx,yy,zz,rr]=race[i+1];
    // Use a sheared cross section so the bends share exactly the same edges as the water.
    for(const side of [-1,0,1]){
      const heights=side?[-.12,.16]:[-.21,-.12],verts:number[]=[];
      for(const [a,b,c,d] of [[x,y,z,r],[xx,yy,zz,rr]]){
        for(const dy of heights)for(const edge of [-1,1])
          verts.push(a,b+dy,c+(side?side*(d+.045)+edge*.045:edge*(d+.08)));
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      const idx=[0,4,2,2,4,6,1,3,5,5,3,7,0,1,4,1,5,4,2,6,3,3,6,7];
      if(i===5)idx.push(4,5,6,6,5,7);
      g.setIndex(idx);g.computeVertexNormals();
      const plank=new T.Mesh(g,new T.MeshStandardMaterial({color:side?cedar:oak,side:T.DoubleSide,roughness:.84,flatShading:true}));
      group.add(plank);
    }
  }
  for(const side of [-1,1]){
    const z=-5.92+side*.405;
    piece(cube,oak,[-98.38,6.19,z],[.16,3.75,.17]);
    solid('trestle',[-98.38,6.19,z],[.16,3.75,.17]);
    piece(cube,0xe9af62,[-98.38,7.87,z],[.18,.078,.19]);
    beam([-98.38,6.8,z],[-99.04,7.54,z-.15-side*.105],.12,.115,cedar);
  }
  piece(cube,oak,[-98.38,7.42,-5.92],[.26,.15,1.1]);
  piece(cube,cedar,[-98.38,8.17,-5.92],[.19,.15,1.16]);
  const gate=new T.Mesh(new T.BoxGeometry(.12,.42,.6),new T.MeshStandardMaterial({color:0x9b4330}));
  gate.name='mill-sluice';gate.position.set(-98.39,7.8,-5.92);group.add(gate);
  // A short arched footbridge. The timber top and collision share each tread.
  for(let i=-6;i<=6;i++){
    const y=by-.0102*i*i,z=bz+i*.274;
    piece(cube,i%2?0xd29759:0xc3864c,[bx,y-.07,z],[deckHalfWidth*2,.14,.271]);
    solid('deck',[bx,y-.104,z],[deckHalfWidth*2,.208,.274]);
  }
  for(const side of [-1,1]){
    const x=bx+side*.755;
    for(const i of [-1,0,1]){
      const y=by-i*i*.256,z=bz+i*1.37;
      piece(cube,oak,[x,y-.04,z],[.115,1.15,.115]);
      piece(cube,0xefba68,[x,y+.525,z],[.14,.055,.14]);
      if(i)beam([x,by+.4,bz],[x,y+.4,z],.084,.085,cedar);
    }
    solid('rail',[x,by+.09,bz],[.11,.69,2.86]);
  }
  function bank(rows:Section[],parent:T.Group){
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],n=Math.ceil((a[0]-b[0])/.27);
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,[x,y,z,r]=a.map((v,k)=>v+(b[k]-v)*f);
        const coastal=parent===shore;
        for(const side of [-1,1]){
          const size=.22+dice()*.24,edge=z+(r+.095)*side;
          bankRock([x,y-.15,edge],[size,.28+dice()*.16,.24+dice()*.13],parent);
          if(coastal){
            bankRock([x,y-1.03,edge+side*.24],[.55,1.11,.46],parent);
            if(j%2===0&&x>-115.5)bankRock([x+.14,y-.91,edge+side*.53],[.78,.72,.62],parent);
          }
          if(!coastal&&Math.abs(x-bx)>.97&&dice()<.38){
            for(let k=-2;k<=2;k++)piece(leaf,k%2?0x427353:0x81ac56,[x+k*.06,y+.12,edge+.19*side],[.041,.18+dice()*.24,.055],[0,dice(),k*-.32]);
            for(let k=0;k<4;k++)piece(floret,k%2?0xffd273:0xffefe1,[x+dice()*.2,y+.29+dice()*.16,edge+.26*side],[.46,.47,.46]);
          }
        }
      }
    }
  }
  bank(brook,group);bank(cascade,shore);
  // A few pools of gravel give the refracted image a fixed reference for the current.
  // Use the existing rock batches and a separate seed to preserve the banks.
  const gravel=rng('mill-gravel').next;
  for(const [rows,parent] of [[brook,group],[cascade,shore]] as const){
    for(let i=1;i<rows.length;i++){
      const [x,y,z,r]=rows[i-1],[xx,yy,zz,rr]=rows[i];
      if(y-yy>(x-xx)*.24)continue;
      for(let j=0;j<Math.floor((x-xx)*3);j++){
        const u=.15+.7*gravel(),side=(gravel()-.5)*1.4;
        for(let k=0;k<5;k++){
          const a=k*2.4,d=k ? .11+gravel()*.1 : 0,size=k ? .032+.061*gravel() : .09+.052*gravel();
          const t=T.MathUtils.clamp(u+d*Math.cos(a)/(xx-x),.09,.91);
          piece(stone,stones[Math.floor(gravel()*stones.length)],
            [x+(xx-x)*t,y+(yy-y)*t-.155,z+(zz-z)*t+side*(r+(rr-r)*t)+d*Math.sin(a)],
            [size,.7*size,size*.83],[0,gravel()*Math.PI,0],parent);
        }
      }
    }
  }
  // Break up the straight edge of the submerged bed where it meets the sand.
  const [mouthX,mouthY,mouthZ,mouthRadius]=cascade[cascade.length-1];
  for(let i=-5;i<=5;i++){
    const size=.18+.12*gravel();
    piece(stone,stones[Math.floor(gravel()*stones.length)],
      [mouthX-.1*gravel(),mouthY-.16*gravel(),mouthZ+.18*i*mouthRadius],
      [size*1.25,size*.81,size],[.1,gravel()*Math.PI,.12],shore);
  }
  // A continuous stone bed closes gaps between boulders even from below the cascade.
  for(const [rows,parent] of [[brook,group],[cascade,shore]] as const){
    const verts:number[]=[],idx:number[]=[];
    rows.forEach(([x,y,z,r],i)=>{
      for(const side of [-1,1])verts.push(x,y,z+side*r,x,y-(parent===shore?2.3:.46),z+side*r);
      const k=i*4;
      if(i)for(const d of [k,k+2])idx.push(d-4,d-3,d,d,d-3,d+1);
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
    parent.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0x58645d,side:T.DoubleSide})));
  }
  const lantern=new T.MeshStandardMaterial({color:0xffd89b,emissive:0xff982e});
  for(const [x,y,z] of [[-98.1,6.52,-4.65],[bx+.755,by+.47,bz+1.37],[bx-.755,by+.47,bz-1.37]]){
    const lamp=new T.Mesh(new T.CylinderGeometry(.116,.13,.26,8),lantern);
    lamp.position.set(x,y,z);group.add(lamp);
    boxes.push({name:'mill-lantern',min:[x-.14,y-.178,z-.14],max:[x+.14,y+.178,z+.14],camera:false,climbable:false});
    for(const s of [-1,1])piece(cube,oak,[x,y+.153*s,z],[.28,.049,.28]);
    if(x>-99){
      piece(cube,oak,[x,5.34,z],[.109,2.06,.109]);
      boxes.push({name:'mill-lantern-post',min:[x-.065,4.31,z-.065],max:[x+.065,6.37,z+.065],camera:false,climbable:false});
    }
    else piece(cube,oak,[x,by+.30,z],[.094,.13,.094]);
  }
  for(const [parent,shapes] of batches)for(const [geo,items] of shapes){
    const mesh=new T.InstancedMesh(geo,geo===outcrop||geo===stone?
      homeSurfaceMaterial('stone',0xffffff,{vertexColors:true,mapping:'box'}):new T.MeshStandardMaterial({
        roughness:.9,vertexColors:geo===fern||geo===floret,side:geo===fern||geo===floret?T.DoubleSide:T.FrontSide,
      }),items.length);
    mesh.name='mill-bank-'+(geo===outcrop?'outcrop':geo.type);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xd5ebe3,transparent:true,opacity:.54,depthWrite:false}),104);
  foam.name='mill-spray-fx';foam.frustumCulled=false;group.add(foam);
  const mist=new T.InstancedMesh(leaf,new T.MeshBasicMaterial({color:0xeaffff,transparent:true,opacity:.042,depthWrite:false}),13);
  mist.frustumCulled=false;shore.add(mist);
  const butterflies=new T.InstancedMesh(leaf,new T.MeshBasicMaterial({color:0xffb12d}),8);
  butterflies.frustumCulled=false;group.add(butterflies);
  let wheel:T.Object3D|undefined,streamClock=0,axleClock=0;
  const matrix=new T.Matrix4(),wingSize=new T.Vector3(.066,.012,.047);
  return {group,boxes,shoreBoxes,fluids,footprints,shore,gate,
    update(t:number,dt:number,drive:MillDrive,day:number,distance:number,coastal:boolean){
      group.visible=distance<78;
      if(!group.visible)return;
      shore.visible=coastal;
      wheel??=mill.getObjectByName('Wheel');
      if(wheel)wheel.rotation.x=drive.angle;
      gate.position.y=T.MathUtils.damp(gate.position.y,drive.closed?7.805:8.12,6,dt);
      water.ice.value=drive.frozen?1:0;
      water.flow.value=drive.flow;
      foam.material.color.setHex(0xd5ebe3).multiplyScalar(.09+.91*day);
      mist.material.opacity=.042*(.12+.88*day);
      water.phase.value=(water.phase.value+dt*drive.flow*1.05)%10000;
      falls.visible=spill.visible=drive.frozen||drive.flow>.035;
      lantern.emissiveIntensity=2.35*(1-day);
      foam.visible=distance<34&&drive.flow>.035;
      mist.visible=foam.visible;
      butterflies.visible=distance<34&&day>.18&&activeAnimal('butterfly');
      const time=water.phase.value;
      if(distance<34){
        foam.count=coastal?104:44;
        for(let i=0;i<foam.count;i++){
          const f=(time*1.53+i*.618)%1,a=i*7.28;
          const [x,y,z]=i<22?race[9]:i<44?brook[2]:i<61?cascade[7]:i<78?cascade[10]:[-116.2,SEA_LEVEL,-8.08];
          const s=(.009+.026*(i%5)/5)*(1-f*.72)*Math.min(1.5,drive.flow);
          matrix.makeScale(s,s*1.47,s).setPosition(x+Math.cos(a)*f*.67,y+f*(i<22?-.9:1.76-1.8*f),z+Math.sin(a)*(i<44?.45:.96)*(.38+f));
          foam.setMatrixAt(i,matrix);
        }
        foam.instanceMatrix.needsUpdate=true;
        for(let i=0;i<13;i++){
          const f=(time*.57+i*.43)%1;
          mist.setMatrixAt(i,matrix.makeScale(.39+f*.4,.19+f*.19,.42).setPosition(-116.38-f*.8,SEA_LEVEL+.13+f*.63,-8.08+Math.sin(i*5+time)*.82));
        }
        mist.instanceMatrix.needsUpdate=true;
        for(let i=0;i<8;i++){
          const n=i>>1,flap=(i%2?1:-1)*(.7+.66*Math.sin(t*26+n));
          matrix.makeRotationZ(flap).scale(wingSize).setPosition(-102.25+Math.sin(t+n*3)*.86+(i%2?.04:-.04),5.14+.2*Math.sin(t*2+n),-8.13+Math.cos(t*.8+n)*.4);
          butterflies.setMatrixAt(i,matrix);
        }
        butterflies.instanceMatrix.needsUpdate=true;
      }
      if(distance<13&&drive.flow>.12){
        streamClock-=dt;axleClock-=dt*drive.speed;
        const gain=(1-distance/13)*Math.min(1.18,drive.flow);
        if(streamClock<=0){playCue('millStream',gain);streamClock=.43;}
        if(axleClock<=0){playCue('millAxle',gain);axleClock=1.56;}
      }
    }};
}
