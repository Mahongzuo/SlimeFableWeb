// Build a comparison bundle without writing into the checkout or live preview.
import {build} from 'vite';
import {relative} from 'node:path';
import {execFileSync} from 'node:child_process';
const ref=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const changed=new Set(execFileSync('git',['diff','--name-only',ref,'--','src','content'],{encoding:'utf8'}).trim().split('\n'));
await build({publicDir:false,build:{outDir:'.cache/resonance/base-'+ref.slice(0,10)},plugins:[{
 name:'compare-production',enforce:'pre',
 load(id){
  const path=relative(process.cwd(),id).replaceAll('\\','/');
  if(changed.has(path))return execFileSync('git',['show',ref+':'+path],{encoding:'utf8',maxBuffer:16000000});
 }
}]});
