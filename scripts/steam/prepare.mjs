// Both targets consume the same approved source tree. Never synthesize over a master.
import {mkdtempSync,mkdirSync,cpSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reusableSource} from './source-cache.mjs';
import assert from 'node:assert/strict';
const changes=JSON.parse(readFileSync('docs/steam/asset-changes.json','utf8'));
for(const [key,{after}] of Object.entries(changes)){
 assert(/^(public|src\/audio|src-tauri\/icons)\//.test(key)&&!key.includes('..'));
 if(after==='retired')assert(!existsSync(key),'Retired resource has returned: '+key);
 else assert.equal(createHash('sha256').update(readFileSync(key)).digest('hex'),after,'Review changed master: '+key);
}
mkdirSync('.cache/steam',{recursive:true});
if (reusableSource()) console.log('Reusing byte-identical common assets');
else {
 const root=mkdtempSync('.cache/steam/source-');
 cpSync('public',root,{recursive:true});
 writeFileSync('.cache/steam/source.txt',root);
 console.log('Staged common web and Steam assets',root);
}
