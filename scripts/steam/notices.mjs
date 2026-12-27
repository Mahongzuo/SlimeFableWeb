import {existsSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {homedir} from 'node:os';

export function notices(content,feature){
 const registry=join(process.env.CARGO_HOME||join(homedir(),'.cargo'),'registry','src');
 const dirs=readdirSync(registry);
 const tree=execFileSync('cargo',['tree','--locked','--offline','--manifest-path','src-tauri/Cargo.toml','--features',feature+',custom-protocol','--prefix','none','--format','{p} {l}','--edges','normal','--no-dedupe'],{encoding:'utf8',maxBuffer:1024*1024*48});
 const records=['Third-party software\n\nSteamworks SDK and Microsoft Edge WebView2 are separately licensed by their publishers.\n'];
 const append=(file)=>records.push(readFileSync(file,'utf8'));
 records.push('three');append('node_modules/three/LICENSE');
 records.push('@tauri-apps/api');append('node_modules/@tauri-apps/api/LICENSE_MIT');
 for(const line of [...new Set(tree.trim().split(/\r?\n/))].sort()){
   if(line.startsWith('slimefable '))continue;
   const [,name,v]=line.match(/^([^ ]+) v([^ ]+)/)??[];
   const folder=dirs.map(d=>join(registry,d,name+'-'+v)).find(p=>existsSync(p));
   if(!folder)throw Error('Missing crate '+line);
   records.push('----- '+line+' -----');
   for(const f of readdirSync(folder,{withFileTypes:true})){
     if(f.isFile()&&/^(license|licence|notice|copying)([._-]|$)/i.test(f.name))append(join(folder,f.name));
   }
 }
 writeFileSync(join(content,'notices','Software.txt'),records.join('\n\n'));
}
