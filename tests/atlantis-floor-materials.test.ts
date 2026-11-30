import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {gunzipSync} from 'node:zlib';
import {surfaceFamily} from '../src/home/islands/outer/source-materials';

const assets=new URL('../public/ocean/atlantis/',import.meta.url);

function materialIds(model:string) {
  const pack=readFileSync(new URL(`models${Math.floor(Number(model.slice(1))/6)}.pack`,assets));
  const headerSize=pack.readUInt32LE(0),start=4+headerSize;
  const [offset,length]=JSON.parse(pack.toString('utf8',4,start))[model] as [number,number];
  const mesh=gunzipSync(pack.subarray(start+offset,start+offset+length));
  const ids=new Set<number>();
  for(let i=0;i<mesh.readUInt32LE(0);i++)ids.add(mesh[24+i*20]);
  return ids;
}

test('both south harbor LODs route the authored terrace and steps to the stone shader',()=>{
  for(const model of ['m169','f169']){
    const ids=materialIds(model);
    assert.ok(ids.has(12)&&ids.has(14),model);
    assert.equal(surfaceFamily(12,true),surfaceFamily(14,true));
    assert.equal(surfaceFamily(12,true),6);
  }
  assert.equal(surfaceFamily(12,false),0);
});

test('the Atlantis city mesh retains its ground ID and authored paving, bed, and path mask',()=>{
  assert.ok(materialIds('m0').has(13));
  assert.equal(surfaceFamily(13,true),7);
  const mask=gunzipSync(readFileSync(new URL('ground-mask.gz',assets)));
  const maskAt=(x:number,z:number,c:number)=>mask[4*(Math.floor((z+1024)/2)*1024+Math.floor((x+1024)/2))+c];
  assert.equal(mask.length,1024*1024*4);
  assert.ok(maskAt(0,100,0)>230,'the southern spoke is paved');
  for(const channel of [1,3]){
    let cells=0;
    for(let z=-380;z<380;z+=2)for(let x=-380;x<380;x+=2){
      if(x*x+z*z<390*390&&maskAt(x,z,channel)>160)cells++;
    }
    assert.ok(cells>200,`city mask channel ${channel}`);
  }
});
