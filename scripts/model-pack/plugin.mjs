import {appendFileSync,cpSync,existsSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hash,packModels} from './codec.mjs';

const facade=fileURLToPath(new URL('../../src/assets/packed-models/loader.js',import.meta.url)).replaceAll('\\','/');
const virtual='virtual:slime-models';
const gltf=/^three\/(?:addons|examples\/jsm)\/loaders\/GLTFLoader\.js$/;

export function sizes(root){
  const sizes={};
  for(const file of readdirSync(root,{recursive:true,withFileTypes:true})){
    if(!file.isFile())continue;
    const path=join(file.parentPath,file.name);
    sizes[relative(root,path).split(sep).join('/')]=statSync(path).size;
  }
  return sizes;
}

function report(dir,root,models,common){
  const paths=sizes(dir);
  const expected=new Set([common,...models.map(m=>m.file)]);
  for(const file of Object.keys(paths)){
    if(/\.(glb|sfm)$/.test(file)&&!expected.has(file))throw new Error('Unexpected duplicate model: '+file);
  }
  for(const file of expected)if(!paths[file])throw new Error('Missing model data: '+file);
  const stats=Object.fromEntries(models.map(m=>[m.key,{file:m.file,bytes:m.original,packed:paths[m.file],sha256:m.sha256}]));
  const total=Object.values(paths).reduce((a,b)=>a+b,0);
  const savings=models.reduce((sum,m)=>sum+m.original-paths[m.file],0)-(paths[common]??0);
  const folder=join(root,'.cache/model-pack/reports');
  mkdirSync(folder,{recursive:true});
  const path=join(folder,hash(relative(root,dir)).slice(0,12)+'.json');
  const previous=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):null;
  const delta=previous?total-previous.total:null;
  const original=models.reduce((s,m)=>s+m.original,0);
  const result={time:new Date().toISOString(),output:relative(root,dir),total,delta,modelCount:models.length,
    original,packed:original-savings,modelSavings:savings,savedPercent:original?100*savings/original:0,common,commonSize:paths[common]};
  writeFileSync(path,JSON.stringify({...result,models:stats},null,2)+'\n');
  appendFileSync(join(folder,'history.jsonl'),JSON.stringify(result)+'\n');
  console.log('[models]',models.length,'verified, saved',(savings/1e6).toFixed(2),'MB ('+(100*savings/original).toFixed(2)+'%), build',
    (total/1e6).toFixed(2),'MB, delta',delta===null?'first build':delta+' bytes',relative(root,path));
}

export function modelPack(){
  let config,models,common,index,loaded;
  return {
    name:'slime-lossless-models',enforce:'pre',apply:'build',
    config(){return {build:{copyPublicDir:false}};},
    configResolved(c){config=c;},
    resolveId(id,importer){
      if(id===virtual)return '\0'+virtual;
      if(gltf.test(id)&&importer!==facade)return facade;
    },
    buildStart(){
      loaded=false;
      const root=config.publicDir;
      const keys=Object.keys(sizes(root)).filter(k=>k.endsWith('.glb')).sort();
      const result=packModels(root,keys);
      index={};
      models=result.models.map(({key,raw,pooled,data,sha256,original})=>{
        const file=raw?key:key.slice(0,-4)+'.'+hash(data).slice(0,16)+'.sfm';
        if(!raw)index['/'+key]=['/'+file,pooled?1:0];
        this.emitFile({type:'asset',fileName:file,source:data});
        return {key,file,original,sha256};
      });
      common='assets/model-pool-'+hash(result.compressedPool).slice(0,16)+'.sfm';
      this.emitFile({type:'asset',fileName:common,source:result.compressedPool});
    },
    load(id){
      if(id!=='\0'+virtual)return;
      loaded=true;
      return 'export const index='+JSON.stringify(index)+',poolPath='+JSON.stringify('/'+common);
    },
    generateBundle(){
      if(!loaded)throw new Error('Packed model loader missing from bundle');
    },
    writeBundle(options){
      const dir=resolve(options.dir);
      // Vite normally copies public verbatim. Copy only the non-model files,
      // leaving every source model intact and never creating a second output copy.
      cpSync(config.publicDir,dir,{recursive:true,filter:path=>!path.endsWith('.glb')});
      report(dir,config.root,models,common);
    },
  };
}
