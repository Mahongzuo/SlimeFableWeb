import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {BufferGeometry,BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3,Box3} from 'three';

const root=new URL('../public/ocean/four-harbors/',import.meta.url);
function unpack(file,key){
  const bytes=fs.readFileSync(new URL(file,root)),size=bytes.readUInt32LE();
  const index=JSON.parse(bytes.toString('utf8',4,4+size));
  const [offset,length]=index[key];
  return gunzipSync(bytes.subarray(4+size+offset,4+size+offset+length));
}
function placed(x,z,scale){
  const ix=Math.floor(x/128),iz=Math.floor(z/128);
  const rows=JSON.parse(unpack('r'+Math.floor(ix/4)+'_'+Math.floor(iz/4)+'.pack','d'+ix+'_'+iz));
  for(const [type,instances] of Object.entries(rows))for(let i=0;i<instances.length;i+=10){
    if(Math.hypot(instances[i]-x,instances[i+2]-z)<.02&&Math.abs(instances[i+3]-scale)<.001)
      return {type:Number(type),transform:instances.slice(i,i+9)};
  }
  throw Error('Missing production instance at '+[x,z,scale]);
}
function model({type},level){
  const data=unpack('models'+Math.floor(type/6)+'.pack',level+type);
  const vertices=data.readUInt32LE(),count=data.readUInt32LE(4),positions=new Float32Array(vertices*3);
  for(let i=0;i<vertices;i++)for(let j=0;j<3;j++)positions[i*3+j]=data.readFloatLE(8+20*i+4*j);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(positions,3));
  const indices=new Uint32Array(count);
  for(let i=0;i<count;i++)indices[i]=data.readUInt32LE(8+20*vertices+i*4);
  geometry.setIndex(new BufferAttribute(indices,1));
  return new Mesh(geometry,new MeshBasicMaterial());
}
const probes={footings:0,wallGaps:0,ledges:0},clearances={};
function distance(mesh,origin,dir,limit){
  return new Raycaster(new Vector3(...origin),new Vector3(...dir),0,limit).intersectObject(mesh)[0]?.distance??Infinity;
}
const main=placed(34,-72,1.18),small=placed(-76,74,.48),west=placed(-54,-68,1.43);
for(const level of ['m','f']){
  for(const tower of [main,small]){
    const mesh=model(tower,level);
    for(const swap of [true,false])for(const side of [-1,1])for(const hand of [-1,1]){
      const x=hand*6.18,z=side*18.85,pt=(u,y,v)=>swap?[v,y,u]:[u,y,v];
      for(const delta of [-.65,0,.65]){
        assert.ok(Math.abs(distance(mesh,pt(x+delta,.08,z),[0,-1,0],.10)-.08)<.001,'stone footing');
        probes.footings++;
      }
      for(const [y,halfWidth] of [[-.60,.765],[-1.15,.88]]){
        assert.ok(Math.abs(distance(mesh,pt(x+1,y,z),swap?[0,0,-1]:[-1,0,0],.5)-(1-halfWidth))<.001,'continuous stone base');
        probes.footings++;
      }
    }
  }
  const gate=model(west,level);
  for(let tier=0;tier<12;tier++)for(const side of [-1,1])for(const lane of [-1,0,1]){
    const y=10.1+tier*4.40,edge=(35.2-tier*2.03)/2,z=-8+lane*(15.6-tier*.86)*.31;
    for(const h of [1.65,3.06]){
      const start=[side*(edge+.08),y+h,z];
      assert.ok(Math.abs(distance(gate,start,[-side,0,0],.12)-.08)<.002,'gate face');
      const gap=distance(gate,start,[side,0,0],1.5);
      assert.ok(gap>.14&&gap<1.05,'separate ornament and wall');
      probes.wallGaps++;
    }
    assert.ok(Math.abs(distance(gate,[side*(edge+1.57),y+.80,z],[0,-1,0],.09)-.06)<.001,'ornament seat');
    probes.ledges++;
  }
}
function bounds(instance){
  const mesh=model(instance,'m'),[x,y,z,k,qx,qy,qz,qw,sy]=instance.transform;
  mesh.position.set(x,y,z);mesh.quaternion.set(qx,qy,qz,qw).normalize();mesh.scale.set(k,k*sy,k);
  return new Box3().setFromObject(mesh,true);
}
const gateBounds=bounds(west),pavilionBounds=bounds(small);
for(const [name,first,second] of [
  ['westGateToSmallPagoda',gateBounds,pavilionBounds],
  ['westGateToMainPagoda',gateBounds,bounds(main)],
  ['prayerHallToSmallPagoda',bounds(placed(10,74,1.34)),pavilionBounds],
  ...[0,1,2].map(i=>['westGateToArcade'+i,gateBounds,bounds(placed(-74-25*(i+.5)/3,-32,1))])
]){
  const gap=Math.max(...['x','z'].flatMap(k=>[first.min[k]-second.max[k],second.min[k]-first.max[k]]));
  assert.ok(gap>1,name+' clearance '+gap);
  clearances[name]=Number(gap.toFixed(2));
}
const field=gunzipSync(fs.readFileSync(new URL('court-occlusion.gz',root)));
assert.equal(field.length,256*112*256*4);
function upwardVisibility(x,y,z){
  // Match the GPU's linear filtering, which places texel centres at half a metre.
  const p=[x+128-.5,y-15+.95-.5,z+128-.5],base=p.map(Math.floor),f=p.map((v,i)=>v-base[i]);
  let blocked=0;
  for(let iz=0;iz<2;iz++)for(let iy=0;iy<2;iy++)for(let ix=0;ix<2;ix++){
    const weight=(ix?f[0]:1-f[0])*(iy?f[1]:1-f[1])*(iz?f[2]:1-f[2]);
    const i=4*(base[0]+ix+256*(base[1]+iy+112*(base[2]+iz)));
    blocked+=weight*(field[i]/255+.70*(field[i+2]-128)/127);
  }
  return Number(Math.min(1,Math.max(.27,1-1.45*Math.max(0,blocked-.025))).toFixed(3));
}
const towerMesh=model(main,'m');
const [x,y,z,k,qx,qy,qz,qw]=main.transform;
towerMesh.position.set(x,y,z);towerMesh.quaternion.set(qx,qy,qz,qw).normalize();towerMesh.scale.setScalar(k);
const porch=towerMesh.localToWorld(new Vector3(14,0,12));
const courtLighting={underPagodaGallery:upwardVisibility(porch.x,porch.y,porch.z),openPavement:upwardVisibility(0,18,112)};
assert.ok(courtLighting.underPagodaGallery<courtLighting.openPavement-.12,JSON.stringify(courtLighting));
const report={probes,clearanceMetres:clearances,upwardAmbientVisibility:courtLighting};
fs.writeFileSync(new URL('../qa/evidence/four-sanctuaries-geometry.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(report);
