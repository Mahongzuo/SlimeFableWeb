import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import assert from 'node:assert/strict';
import {recordSource} from './source-cache.mjs';
const hash=file=>createHash('sha256').update(read(file)).digest('hex');
const list=dir=>readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>posix.join(f.parentPath.replaceAll('\\','/'),f.name).slice(dir.length+1)).sort();
const web='.cache/steam/web',out='release/steam/audit',source=read('.cache/steam/source.txt','utf8').trim();
const reports='.cache/model-pack/reports';
const report=list(reports).filter(p=>p.endsWith('.json')).map(p=>JSON.parse(read(reports+'/'+p))).find(r=>r.output?.replaceAll('\\','/')===web);
assert(report&&existsSync(web+'/'+report.common),'Missing current Steam model report');
mkdirSync(out,{recursive:true});
const files=list('public'),notices=files.filter(f=>/(?:^|\/)(credits|notice|license|attribution)/i.test(f));
const changes=JSON.parse(read('docs/steam/asset-changes.json','utf8'));
assert.deepEqual(list(source),files,'Steam and web inventories differ');
const rows=[['asset','Steam source SHA256','packed file','nearest notice (check coverage)','review status','original SHA256']];
const seen=new Set(),counts={};
for(const file of files){
 const packed=report.models[file],target=packed?.file??file;
 const sha=hash(source+'/'+file),orig=hash('public/'+file);
 assert(existsSync(web+'/'+target),target);
 assert.equal(packed?.sha256??hash(web+'/'+target),sha,file);
 const credit=notices.filter(n=>file.startsWith(posix.dirname(n)+'/')).sort((a,b)=>b.length-a.length)[0]??'';
 const change=changes['public/'+file],replacement=!!change&&!notices.includes(file);
 assert.equal(sha,orig,'Unexpected difference: '+file);
 if(change)assert.equal(sha,change.after,file);
 if(replacement)seen.add(file);
 if(notices.includes(file))assert(!/noncommercial|non-commercial|cc by-nc|禁止商用/i.test(read(source+'/'+file,'utf8')),file);
 const status=replacement?'shared master - see provenance ledger':
  notices.includes(file)?'credit text':file.includes('dreamworld')?'DreamWorld source match - see provenance ledger':
  /ranch\/(otter|capybara|red-panda)/.test(file)?'Meshy disclosure - review':
  credit?'check attribution and scope':'check source and distribution rights';
 counts[status]=(counts[status]??0)+1;
 rows.push([file,sha,target,credit,status,change?.before??orig]);
}
for(const [key,{after}] of Object.entries(changes)){
 if(after==='retired')assert(!existsSync(key)&&!existsSync(web+'/'+key.slice(7)),key);
 else assert.equal(hash(key),after,key);
}
const packaged=list(web);
assert(!packaged.some(f=>/\.glb$|\.map$|\.env|\.pfx$|\.pem$/i.test(f)));
const csv=rows=>'\ufeff'+rows.map(row=>row.map(s=>'"'+s.replaceAll('"','""')+'"').join(',')).join('\r\n');
write(out+'/public.csv',csv(rows));
write(out+'/web.csv',csv([['file','SHA256'],...packaged.map(p=>[p,hash(web+'/'+p)])]));
const summary={publicFiles:files.length,models:report.modelCount,packaged:packaged.length,replaced:[...seen],counts};
write(out+'/review.json',JSON.stringify(summary,null,2));
recordSource(source);
console.log('Checked',files.length,'public files,',report.modelCount,'models,',seen.size,'replacements.',counts);
