import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const dir=new URL('../public/ocean/cangque/',import.meta.url);
const read=name=>readFileSync(new URL(name,dir));
const manifest=JSON.parse(gunzipSync(read('manifest.gz')));
const dimensions=new Map(manifest.landTiles.map(([x,z,n])=>[x+'_'+z,n]));
const cells=new Map();
for(const file of readdirSync(dir).filter(f=>f.endsWith('.pack'))){
  const raw=read(file),start=4+raw.readUInt32LE(0);
  const index=JSON.parse(raw.toString('utf8',4,start));
  for(const [key,[off,len]] of Object.entries(index)){
    if(key[0]!=='g')continue;
    const buffer=gunzipSync(raw.subarray(start+off,start+off+len)),id=key.slice(1),n=dimensions.get(id);
    assert.equal(buffer.byteLength,n*n*10);
    const data=buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
    cells.set(id,{n,h:new Float32Array(data,0,n*n),grass:new Uint8Array(data,n*n*6,n*n)});
  }
}
assert.equal(cells.size,manifest.landTiles.length);
let seams=0,maxSeamError=0;
for(const [x,z] of manifest.landTiles){
  const a=cells.get(x+'_'+z);
  for(const [dx,dz] of [[0,1],[1,0]]){
    const b=cells.get((x+dx)+'_'+(z+dz));if(!b)continue;
    function height(tile,high,t){
      const u=t*(tile.n-1),i=Math.floor(u),j=Math.min(tile.n-1,i+1),f=u-i;
      const k=high?tile.n-1:0,at=p=>tile.h[dx?p*tile.n+k:k*tile.n+p];
      return at(i)*(1-f)+at(j)*f;
    }
    const n=Math.max(a.n,b.n);
    for(let k=0;k<n;k++){
      const t=k/(n-1);maxSeamError=Math.max(maxSeamError,Math.abs(height(a,true,t)-height(b,false,t)));seams++;
    }
  }
}
assert.ok(maxSeamError<.001,'terrain edge height mismatch '+maxSeamError);
let comparisons=0;
for(const [file,ranges] of [['horizon.gz',manifest.farRanges],['horizon-low.gz',manifest.lowRanges]]){
const far=gunzipSync(read(file)),vertices=far.readUInt32LE(0),total=far.readUInt32LE(4);
const indexOffset=8+12*vertices;
for(const [x,z,first,count] of ranges){
  const {n,h}=cells.get(x+'_'+z),step=128/(n-1);
  const boundary=new Set();
  for(let i=first;i<first+count;i++)boundary.add(far.readUInt32LE(indexOffset+4*i));
  for(const i of boundary){
    const vx=far.readFloatLE(8+12*i)-128*x,vz=far.readFloatLE(16+12*i)-128*z;
    if(vx!==0&&vx!==128&&vz!==0&&vz!==128)continue;
    const y=far.readFloatLE(12+12*i);
    assert.ok(Math.abs(y-h[vz/step*n+vx/step])<.001);comparisons++;
  }
}
assert.equal(indexOffset+4*total,far.length);
}
const nearest=JSON.parse(readFileSync(new URL('../src/home/islands/cangque/placement.json',import.meta.url))).nearest;
const distance=Math.hypot(nearest.home[0]-nearest.island[0],nearest.home[1]-nearest.island[1]);
assert.ok(Math.abs(distance-1000)<1);
const dry=manifest.doors.filter(d=>d.unit);
assert.equal(manifest.doors.length,52);assert.equal(dry.length,24);
console.log(JSON.stringify({distance,tiles:cells.size,seamSamples:seams,maxSeamError,nearFarEdgeVertices:comparisons,doors:manifest.doors.length,units:dry.length}));

