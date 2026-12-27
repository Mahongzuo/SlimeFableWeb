import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const dir='public/models/simpond/',stage='.cache/steam/rights/pond/';
const files=readdirSync(stage).filter(f=>f.endsWith('.glb'));
assert.equal(files.length,16);
for(const f of files){
 assert(readdirSync(dir).includes(f));
 const data=readFileSync(stage+f),doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
 assert('COLOR_0'in doc.meshes[0].primitives[0].attributes);
 if(/frog|newt/.test(f)){
  assert(doc.skins[0].joints.length>=10);
  assert.deepEqual(doc.animations.map(a=>a.name),f.includes('frog')?['sit','hop','croak','float','swim']:['rest','walk','court','swim']);
 }
}
for(const f of files)copyFileSync(stage+f,dir+f);
for(const [i,id] of ['dragonfly','damselfly'].entries()){
 const wing=i?'M5 75 Q115 53 395 40 Q548 29 589 63 Q618 106 486 111 Q243 102 5 75Z':'M4 74 Q188 27 482 15 Q593 16 597 67 Q596 128 459 132 Q353 135 222 109 Q98 103 4 74Z';
 const ink=i?'#76492f':'#245558';
 const veins=Array.from({length:28},(_,j)=>{let x=17+j*21;return '<path d="M'+x+' 8 l23 46 -10 21 28 40 -4 40"/>'}).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="768" height="224" viewBox="0 0 600 150" preserveAspectRatio="none"><defs><clipPath id="w"><path d="'+wing+'"/></clipPath><linearGradient id="a" x2="0.7" y2="1"><stop stop-color="#a3f1ee"/><stop offset=".55" stop-color="#ecfcff" stop-opacity=".51"/><stop offset="1" stop-color="#8dd9e8"/></linearGradient></defs><path d="'+wing+'" fill="url(#a)" stroke="'+ink+'" stroke-width="3"/><g clip-path="url(#w)" stroke="'+ink+'" fill="none" opacity=".79"><g stroke-width="1.6">'+veins+'</g><path stroke-width="2.7" d="M0 76Q338 30 620 55 M0 80 Q260 48 605 75 M34 78 Q419 69 605 101 M146 79 L312 111 506 117 M270 56L384 24 528 18"/><path fill="#ba6727" d="M489 18l14 28 49 1 -11 -28Z"/></g></svg>';
 writeFileSync('release/steam/masters/pond/'+id+'.svg',svg);
 await sharp(Buffer.from(svg)).webp({lossless:true}).toFile(dir+id+'-wings.webp');
}
const text=readFileSync('.cache/steam/rights/original/public/models/simpond/NOTICE.txt','utf8').split('2. Pond')[0];
writeFileSync(dir+'NOTICE.txt',text+'2. Dewdrop pond collection. Original Blender geometry, pigments, motion rigs and vector wings made for SlimeFable, 2026. AI-assisted procedural authoring.\n'+files.sort().join(', ')+', dragonfly-wings.webp, damselfly-wings.webp.\n');
