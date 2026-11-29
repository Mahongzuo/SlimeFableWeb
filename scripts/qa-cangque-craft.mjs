// Probe the shipped architecture and collision boxes in the same local axes as the game.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';

const dir = new URL('../public/ocean/cangque/',import.meta.url);
const read = name => readFileSync(new URL(name,dir));
const boxes = [], instances = [];
for (const file of readdirSync(dir).filter(f=>f.endsWith('.pack'))) {
  const pack=read(file), start=4+pack.readUInt32LE(0);
  for (const [name,[off,len]] of Object.entries(JSON.parse(pack.toString('utf8',4,start)))) {
    if (!name.startsWith('d')) continue;
    const district=JSON.parse(gunzipSync(pack.subarray(start+off,start+off+len)));
    boxes.push(...district.boxes);
    for (const [type,rows] of Object.entries(district.batches))
      for (let i=0;i<rows.length;i+=10) instances.push({type,x:rows[i],y:rows[i+1],z:rows[i+2]});
  }
}
function mesh(name) {
  const raw=gunzipSync(read(name+'.gz')), n=raw.readUInt32LE(0), end=8+20*n;
  const xyz=new Float32Array(3*n);
  for (let i=0;i<n;i++) for (let j=0;j<3;j++) xyz[3*i+j]=raw.readFloatLE(8+20*i+4*j);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));
  geo.setIndex(new T.BufferAttribute(Uint32Array.from({length:raw.readUInt32LE(4)},(_,i)=>raw.readUInt32LE(end+4*i)),1));
  return new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
}
function boxContains([cx,cz,hx,hz,bottom,top,yaw],x,y,z){
  const u=x-cx,v=z-cz,c=Math.cos(yaw),s=Math.sin(yaw);
  return y>bottom && y<top && Math.abs(u*c-v*s)<hx && Math.abs(u*s+v*c)<hz;
}
function cast(model,from,dir,max){
  return new T.Raycaster(new T.Vector3(...from),new T.Vector3(...dir),0,max).intersectObject(model,false);
}
let entries=0;
for (const {x,y,z,width,depth,bays,scale,plinth,yaw,entrances} of [
  {x:0,y:31,z:-16,width:72,depth:25,bays:9,scale:1,plinth:9.5*.085,yaw:0,entrances:[-1,0,1]},
  {x:-242,y:10,z:22,width:9,depth:7,bays:3,scale:.92,plinth:7*.085,yaw:Math.PI/2,entrances:[0]},
  {x:-231,y:10,z:58,width:12,depth:7,bays:3,scale:1,plinth:4.5*.085,yaw:0,entrances:[0]}
]) {
  const instance=instances.find(i=>i.x===x && Math.abs(i.y-y)<.001 && i.z===z);
  assert.ok(instance,'missing building at '+[x,y,z]);
  const pitch=width*.86/bays, face=depth*.385;
  const variants=['m'+instance.type];
  if (readdirSync(dir).includes('lod'+instance.type+'.gz')) variants.push('lod'+instance.type);
  for (const name of variants) {
    const model=mesh(name);
    for (const index of entrances) for (const side of [-1,1]) {
      for (const clearance of [-.34,0,.34]) {
        const u=index*pitch+clearance/scale, stand=plinth+.8/scale;
        assert.equal(cast(model,[u,stand,side*(face+1)],[0,0,-side],face+1).length,0,name+' entrance mesh');
        for (let v=0;v<=face+1;v+=.15) {
          const wx=x+scale*(u*Math.cos(yaw)+side*v*Math.sin(yaw));
          const wz=z+scale*(-u*Math.sin(yaw)+side*v*Math.cos(yaw));
          assert.ok(!boxes.some(b=>boxContains(b,wx,y+scale*stand,wz)),name+' entrance collider');
        }
      }
      entries++;
    }
  }
}
// Trace from within the shoe towards the drum. An upward-facing cap supplies support.
// A ray intersecting the underside of the shoe itself cannot satisfy this check.
const cityModels=instances.filter(i=>i.x===0 && i.y===0 && i.z===0).map(i=>mesh('m'+i.type));
let shoeProbes=0;
for (const x of [-5.25,5.25]) for (const z of [-59.25,-48.75]) {
  for (const dx of [-1.27,0,1.27]) for (const dz of [-1.27,0,1.27]) {
    const hits=cityModels.flatMap(m=>cast(m,[x+dx,35.405,z+dz],[0,-1,0],.015));
    assert.ok(hits.some(hit=>hit.face.normal.y>.99 && Math.abs(hit.point.y-35.4)<.001),'drum cap');
    assert.ok(boxes.some(b=>boxContains(b,x+dx,35.39,z+dz)),'drum support collider');
    assert.ok(boxes.some(b=>boxContains(b,x+dx,35.41,z+dz)),'stone shoe collider');
    shoeProbes++;
  }
  assert.ok(boxes.some(b=>boxContains(b,x,43.595,z)) && boxes.some(b=>boxContains(b,x,43.605,z)),'capital/deck joint');
}
console.log(JSON.stringify({twoSidedEntranceChecks:entries,shaftCount:4,shoeProbes}));
