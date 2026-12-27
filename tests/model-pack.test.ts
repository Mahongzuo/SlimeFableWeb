import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {packModels} from '../scripts/model-pack/codec.mjs';
import {restore, verifyGLB} from '../src/assets/packed-models/restore.mjs';

test('lossless model pack restores shared animation, texture and ordinary GLB data',()=>{
  const keys=['models/invasion/mantis-mid.glb','models/invasion/mantis-far.glb','forms/Florolo.glb'];
  const {models,compressedPool,sharedCount}=packModels('public',keys);
  assert.ok(sharedCount>0);
  const pool=gunzipSync(compressedPool);
  for(const m of models){
    assert.equal(m.pooled,m.key.startsWith('models/invasion/'));
    const bytes=gunzipSync(m.data);
    const original=readFileSync('public/'+m.key);
    assert.ok(original.equals(m.pooled?restore(bytes,pool):verifyGLB(bytes)));
    if(m.pooled){
      assert.throws(()=>restore(bytes,pool.subarray(0,1)),/range/);
      assert.throws(()=>restore(bytes.subarray(0,bytes.length-1),pool),/tail|range/);
      assert.throws(()=>restore(bytes.subarray(0,12),pool),/size/);
    }
  }
  assert.throws(()=>restore(pool,pool),/format/);
  assert.throws(()=>verifyGLB(Buffer.alloc(20)),/GLB/);
});
