// This module is substituted only by the production packer. Direct parseAsync,
// external URLs and uncompressed models still use the original Three.js loader.
import {FileLoader,LoaderUtils} from 'three';
import {GLTFLoader as OriginalLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {gunzipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {index,poolPath} from 'virtual:slime-models';
import {restore,verifyGLB} from './restore.mjs';

const pending=new Map(),recent=new Map();
const limit=12*1024*1024;
let used=0,pool;

async function inflate(data){
  if(typeof DecompressionStream==='undefined')return gunzipSync(new Uint8Array(data));
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function shared(){
  return pool??=fetch(poolPath).then(response=>{
    if(!response.ok)throw new Error('Shared model data unavailable: '+response.status);
    return response.arrayBuffer();
  }).then(inflate).catch(error=>{pool=undefined;throw error;});
}

function loadBytes(loader,url,pooled,progress){
  const hit=recent.get(url);
  if(hit){
    recent.delete(url);recent.set(url,hit);
    return Promise.resolve(hit);
  }
  const inFlight=pending.get(url);
  if(inFlight)return inFlight;
  const file=new FileLoader(loader.manager).setResponseType('arraybuffer')
    .setRequestHeader(loader.requestHeader).setWithCredentials(loader.withCredentials);
  const job=Promise.all([file.loadAsync(url,progress).then(inflate),pooled?shared():null])
    .then(([bytes,common])=>{
      const result=common?restore(bytes,common):verifyGLB(bytes);
      const buffer=result.byteLength===result.buffer.byteLength?result.buffer:result.slice().buffer;
      recent.set(url,buffer);used+=buffer.byteLength;
      while(used>limit){
        const first=recent.keys().next().value;
        used-=recent.get(first).byteLength;recent.delete(first);
      }
      return buffer;
    }).finally(()=>pending.delete(url));
  pending.set(url,job);
  return job;
}

export class GLTFLoader extends OriginalLoader{
  load(url,onLoad,onProgress,onError){
    const full=new URL(this.path+url,document.baseURI);
    const entry=full.origin===location.origin&&index[full.pathname];
    if(!entry)return super.load(url,onLoad,onProgress,onError);
    const [packed,pooled]=entry;
    const path=this.resourcePath||LoaderUtils.extractUrlBase(full.href);
    this.manager.itemStart(url);
    loadBytes(this,packed,pooled,onProgress)
      .then(bytes=>super.parseAsync(bytes,path))
      .then(onLoad,error=>{
        this.manager.itemError(url);
        if(onError)onError(error);else console.error(error);
      }).finally(()=>this.manager.itemEnd(url));
  }
}
