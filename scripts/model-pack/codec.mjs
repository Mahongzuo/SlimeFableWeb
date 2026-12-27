import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {MAGIC,restore,verifyGLB} from '../../src/assets/packed-models/restore.mjs';

export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const compress=bytes=>gzipSync(bytes,{level:6});
const invasion=key=>key.startsWith('models/invasion/');

// Read bufferView boundaries, without changing JSON, padding or floating point data.
export function ranges(glb){
  verifyGLB(glb);
  const end=20+glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,end));
  const selected=new Set();
  for(const {samplers} of doc.animations??[]){
    for(const {input,output} of samplers){
      for(const i of [input,output])selected.add(doc.accessors[i].bufferView);
    }
  }
  for(const image of doc.images??[])selected.add(image.bufferView);
  const parts=[];
  for(const i of selected){
    const view=doc.bufferViews?.[i];
    if(!view||view.buffer!==0||view.byteLength<64)continue;
    const at=end+8+(view.byteOffset??0),last=at+view.byteLength;
    if(at<end+8||last>glb.length)throw new Error('Out of bounds GLB bufferView');
    const bytes=glb.subarray(at,last);
    parts.push({at,bytes,id:hash(bytes)});
  }
  return parts.sort((a,b)=>a.at-b.at);
}

// First pass retains only hashes. The pool contains only repeated segments.
export function duplicates(root,keys){
  const seen=new Set(),repeated=new Set();
  for(const key of keys)if(invasion(key)){
    for(const {id} of ranges(readFileSync(join(root,key)))){
      if(seen.has(id))repeated.add(id);
      seen.add(id);
    }
  }
  return repeated;
}

export class SharedBytes {
  length=0;
  parts=[];
  offsets=new Map();
  constructor(repeated){this.repeated=repeated;}
  encode(glb){
    const refs=[];
    let cursor=0,removed=0;
    for(const {at,bytes,id} of ranges(glb)){
      if(!this.repeated.has(id)||at<cursor)continue;
      if(!this.offsets.has(id)){
        this.offsets.set(id,this.length);
        this.parts.push(Buffer.from(bytes));
        this.length+=bytes.length;
      }
      refs.push([at,this.offsets.get(id),bytes.length]);
      removed+=bytes.length;
      cursor=at+bytes.length;
    }
    if(!refs.length)return glb;
    const out=Buffer.allocUnsafe(12+12*refs.length+glb.length-removed);
    out.writeUInt32LE(MAGIC,0);out.writeUInt32LE(glb.length,4);out.writeUInt32LE(refs.length,8);
    let i=12,p=12+12*refs.length;
    cursor=0;
    for(const [at,start,len] of refs){
      out.writeUInt32LE(at,i);out.writeUInt32LE(start,i+4);out.writeUInt32LE(len,i+8);i+=12;
      p+=glb.copy(out,p,cursor,at);
      cursor=at+len;
    }
    glb.copy(out,p,cursor);
    return out;
  }
  finish(){return Buffer.concat(this.parts);}
}

export function packModels(root,keys){
  const shared=new SharedBytes(duplicates(root,keys));
  const models=[];
  for(const key of keys){
    const source=verifyGLB(readFileSync(join(root,key)));
    const body=invasion(key)?shared.encode(source):source;
    const packed=compress(body);
    const raw=packed.length>=source.length;
    models.push({key,raw,pooled:!raw&&body!==source,original:source.length,sha256:hash(source),data:raw?source:packed});
  }
  const pool=shared.finish(),compressedPool=compress(pool);
  if(!gunzipSync(compressedPool).equals(pool))throw new Error('Shared pool compression error');
  for(const model of models){
    const bytes=model.raw?model.data:gunzipSync(model.data);
    const restored=model.pooled?restore(bytes,pool):verifyGLB(bytes);
    if(hash(restored)!==model.sha256)throw new Error('Failed to restore '+model.key);
  }
  return {models,compressedPool,sharedCount:shared.parts.length,poolSize:pool.length};
}
