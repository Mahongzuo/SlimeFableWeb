import {readdirSync,existsSync,readFileSync as read,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const root='release/steam',store=root+'/store';
const hash=p=>createHash('sha256').update(read(p)).digest('hex');
const json=f=>JSON.parse(read(f,'utf8'));
const formal=process.argv.includes('--release');
if(formal)execFileSync('python',['scripts/steam/ledger.py','--release'],{stdio:'inherit'});
const valid=id=>/^[1-9]\d{0,9}$/.test(id)&&Number(id)<2**32;
function verifyBuild(name,kind){
 const path=join(root,name),folder=join(path,'content');
 const manifest=json(join(path,'manifest.json'));
 assert.equal(manifest.kind,kind);
 if(kind==='steam'){
  assert(valid(manifest.appId)&&valid(manifest.depotId)&&manifest.appId!==manifest.depotId);
  assert.equal(manifest.appId,process.env.SLIME_STEAM_APP_ID);
  assert.equal(manifest.depotId,process.env.SLIME_STEAM_DEPOT_ID);
 }else{
  assert.equal(manifest.appId,null);
  assert.equal(manifest.depotId,null);
 }
 const files=readdirSync(folder,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>relative(folder,join(f.parentPath,f.name)).replaceAll('\\','/')).sort();
 assert.deepEqual(files,manifest.files.map(f=>f.file).sort());
 for(const f of manifest.files){
  assert(!/steam_appid\.txt|\.env|\.pdb$|\.map$|\.pem$|\.pfx$|\.key$|\.vdf\.bak$|progress\.json|(^|\/)\.git/i.test(f.file),f.file);
  assert.equal(hash(join(folder,f.file)),f.sha256,f.file);
 }
 const qa=kind==='sandbox';
 const bin=qa?'SlimeFable-QA.exe':'SlimeFable.exe';
 const bins=qa?[bin]:[bin,'steam_api64.dll','runtime/WebView2.exe'];
 assert.deepEqual(files.filter(f=>/\.(exe|dll)$/i.test(f)),bins.slice().sort());
 for(const f of bins.slice(0,qa?1:2)){
   const bytes=read(join(folder,f)),offset=bytes.readUInt32LE(60);
   assert.equal(bytes.readUInt32LE(offset),0x4550);
   assert.equal(bytes.readUInt16LE(offset+4),0x8664);
   if(f===bin)assert.equal(bytes.includes(Buffer.from('SLIME_QA_ACCOUNT')),qa,'wrong account mode');
 }
 for(const f of ['Readme.md','notices/Software.txt','notices/models/simpond/NOTICE.txt','notices/audio/environment/CREDITS.txt','notices/audio/slime/CREDITS.txt'])assert(files.includes(f),f);
 if(qa)assert(existsSync(join(path,'play-local.cmd')));
 else{
   assert.equal(hash(join(folder,'install.vdf')),hash('scripts/steam/install.vdf'));
   const script=read(join(path,'app.vdf'),'utf8');
   const template=read('scripts/steam/app.vdf','utf8');
   assert.equal(script,kind==='steam'?template.replaceAll('APP_ID',manifest.appId).replaceAll('DEPOT_ID',manifest.depotId):template);
   assert(/"Preview"\s+"1"/.test(script)&&!/SetLive/i.test(script));
   assert.equal(hash(join(path,'web.csv')),hash(root+'/audit/web.csv'));
 }
 console.log(name,manifest.files.length,'files OK',manifest.files.reduce((n,f)=>n+f.bytes,0),'bytes');
}
if(formal)verifyBuild('windows','steam');
else{verifyBuild('sandbox','sandbox');verifyBuild('unconfigured','unconfigured');}
const catalog=json('docs/steam/achievements.json');
assert.equal(new Set(catalog.map(a=>a.id)).size,40);
assert.equal(catalog.length,40);
const size=async(f,w,h)=>{
 const m=await sharp(join(store,f)).metadata();
 assert.deepEqual([m.width,m.height],[w,h],f);
 if(f.endsWith('logo.png'))assert(m.hasAlpha);
};
for(const lang of ['zh-CN','en']){
 for(const [key,w,h] of [['header',920,430],['library-header',920,430],['small',462,174],['main',1232,706],['vertical',748,896],['library',600,900],['logo',1280,384]])await size(lang+'/'+key+'.png',w,h);
}
await size('common/hero.png',3840,1240);
await size('common/app.jpg',184,184);
await size('common/shortcut.png',256,256);
const cols=['id','zh','condition','en','description','unlocked','locked'];
const table=[cols];
for(const a of catalog){
 assert(/^[A-Z0-9_]+$/.test(a.id)&&a.zh&&a.en&&a.condition&&a.description);
 const base='achievements/'+a.id;
 a.unlocked=base+'.png';a.locked=base+'_locked.png';
 for(const f of [a.unlocked,a.locked])await size(f,256,256);
 assert.notEqual(hash(join(store,a.unlocked)),hash(join(store,a.locked)));
 table.push(cols.map(k=>a[k]));
}
writeFileSync(store+'/achievements.csv','\ufeff'+table.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n'));
const shots=readdirSync(store+'/screenshots').filter(f=>f.endsWith('.jpg'));
assert(shots.length>=5);
for(const f of shots)await size('screenshots/'+f,1920,1080);
const video=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',store+'/SlimeFable-Gameplay.mp4'])).streams;
const [v,a]=video;
assert.deepEqual([v.codec_name,v.width,v.height,v.avg_frame_rate,a.codec_name,a.channels],['h264',1920,1080,'60/1','aac',2]);
assert(Math.abs(+v.duration-+a.duration)<.1&&Math.abs(+v.duration-json(store+'/footage.json').seconds)<.1);
console.log('17 library/store images,',shots.length,'screens,',v.duration,'seconds, 40 bilingual achievement pairs. No Steam server verification.');
