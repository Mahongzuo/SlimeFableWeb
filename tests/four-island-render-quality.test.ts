import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {gunzipSync} from 'node:zlib';
import {modelGeometry} from '../src/home/islands/cangque/graphics';
import {splitIslandCanal} from '../src/home/islands/outer/island-water';
import {plantLevel} from '../src/home/islands/outer/plant-detail';

function meshBytes(island:string,file:string,key:string){
  const pack=readFileSync(new URL(`../public/ocean/${island}/${file}.pack`,import.meta.url));
  const start=4+pack.readUInt32LE(0);
  const [offset,length]=JSON.parse(pack.toString('utf8',4,start))[key] as [number,number];
  return gunzipSync(pack.subarray(start+offset,start+offset+length));
}

test('four foliage bands keep hysteresis and medium improves the nearest plants',()=>{
  assert.deepEqual([45,95,200,280].map(d=>plantLevel(d,.85)),[0,1,2,3]);
  assert.deepEqual([45,95,200,280].map(d=>plantLevel(d,.55)),[1,2,3,3]);
  assert.deepEqual([45,95,200,280].map(d=>plantLevel(d,.6)),[0,1,2,3]);
  assert.equal(plantLevel(10,.25,0),3);
  assert.equal(plantLevel(77,.85,0),0);
  assert.equal(plantLevel(73,.85,1),1);
  assert.equal(plantLevel(81,.85,0),1);
});

test('supplemental foliage packs restore source geometry beyond both shipping variants',()=>{
  for(const [island,type] of [['atlantis',122],['four-harbors',178]] as const){
    const high=meshBytes(island,'foliage-high',String(type)).readUInt32LE(4);
    const middle=meshBytes(island,'foliage-middle',String(type)).readUInt32LE(4);
    assert.ok(high>middle&&middle>0);
    if(island==='atlantis'){
      const prior=meshBytes(island,'models20','m122').readUInt32LE(4);
      assert.equal(high/3,5124);
      assert.ok(prior<high&&prior>middle);
    }
  }
});

test('the canal mirror consumes original flat triangles once and excludes pools and river',()=>{
  const geo=(id:string,t:number)=>{
    const raw=meshBytes(id,'models'+Math.floor(t/6),'m'+t);
    return modelGeometry(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength) as ArrayBuffer,4);
  };
  const atlantis=geo('atlantis',113);
  const {flat,other}=splitIslandCanal(atlantis,6.5,true);
  assert.ok(flat?.index&&other?.index&&atlantis.index);
  assert.equal(flat.index.count+other.index.count,atlantis.index.count);
  assert.equal(flat.boundingBox?.min.y,6.5);
  const flatVertices=flat.getAttribute('sourceMat');
  for(const i of flat.index.array)assert.equal(flatVertices.getY(i),0);
  assert.deepEqual(splitIslandCanal(geo('atlantis',173),6.5,true),{});
  const court=geo('four-harbors',1);
  assert.equal(splitIslandCanal(court,6.8,false).flat,court);
});
