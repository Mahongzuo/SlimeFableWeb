// Reuse only a complete, unchanged staging tree from a successful audit.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';

const keyFile='.cache/steam/source-key.json';
function fingerprint(root) {
 const hash=createHash('sha256');
 const files=readdirSync(root,{recursive:true,withFileTypes:true})
   .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort();
 for(const path of files) {
   hash.update(relative(root,path)).update('\0');
   hash.update(createHash('sha256').update(readFileSync(path)).digest());
 }
 return hash.digest('hex');
}
function recipe(){
 const h=createHash('sha256');
 for(const p of ['prepare.mjs','audit.mjs','littoral.py','surf.py','pond.py','pond-install.mjs','fish-art.py','scores.py','revoice.py','jump.py','glide.py','sound-directions.json','island-directions.json','package-lock.json'])h.update(readFileSync('scripts/steam/'+p));
 return h.update(readFileSync('docs/steam/asset-changes.json')).update(readFileSync('package-lock.json')).digest('hex');
}
export function recordSource(path){
 writeFileSync(keyFile,JSON.stringify({path,recipe:recipe(),original:fingerprint('public'),prepared:fingerprint(path)}));
}
export function reusableSource(){
 try{
  const saved=JSON.parse(readFileSync(keyFile));
  const path=readFileSync('.cache/steam/source.txt','utf8').trim();
  return /^\.cache\/steam\/source-[a-zA-Z0-9_-]{6}$/.test(path)&&saved.path===path&&saved.recipe===recipe()&&
   saved.original===saved.prepared&&saved.original===fingerprint('public')&&saved.prepared===fingerprint(path);
 }catch{return false}
}
