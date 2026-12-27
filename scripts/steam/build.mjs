import {existsSync,readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync,statSync,copyFileSync,renameSync} from 'node:fs';
import {join,relative,resolve,basename,dirname} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {notices} from './notices.mjs';

const qa=process.argv.includes('--qa'),candidate=process.argv.includes('--candidate');
const app=process.env.SLIME_STEAM_APP_ID??'',depot=process.env.SLIME_STEAM_DEPOT_ID??'';
export const validId=s=>/^[1-9]\d{0,9}$/.test(s)&&Number(s)<2**32;
if(!qa&&!candidate&&(!validId(app)||!validId(depot)||app===depot))throw Error('Set the real SLIME_STEAM_APP_ID and SLIME_STEAM_DEPOT_ID first.');
if(process.platform!=='win32')throw Error('Build on Windows x64');
if(qa||candidate)delete process.env.SLIME_STEAM_APP_ID;
const root=resolve('release/steam',qa?'sandbox':candidate?'unconfigured':'windows');
const content=join(root,'content');
const run=(binary,args)=>execFileSync(binary,args,{stdio:'inherit'});
{
 run(process.execPath,[process.env.npm_execpath,'run','steam:web']);
 run(process.execPath,['scripts/steam/audit.mjs']);
 if(!qa&&!candidate)run('python',['scripts/steam/ledger.py','--release']);
 run(process.execPath,['node_modules/@tauri-apps/cli/tauri.js','build','--no-bundle','--features',qa?'steam-qa':'steam','--config',qa?'src-tauri/tauri.qa.conf.json':'src-tauri/tauri.steam.conf.json']);
}
const web='.cache/steam/web';
if(!readFileSync(web+'/index.html','utf8').includes('/boot-'))throw Error('Not a Steam web build');
if(existsSync(content))renameSync(content,join(root,'previous-'+Date.now()));
mkdirSync(join(content,'notices'),{recursive:true});
notices(content,qa?'steam-qa':'steam');
copyFileSync('release/steam/audit/web.csv',join(root,'web.csv'));
const exe=qa?'SlimeFable-QA.exe':'SlimeFable.exe';
copyFileSync('src-tauri/target/release/slimefable.exe',join(content,exe));
copyFileSync('THIRD_PARTY_NOTICES.txt',join(content,'notices','THIRD_PARTY_NOTICES.txt'));
copyFileSync('docs/steam/player-guide.md',join(content,'Readme.md'));
const files=dir=>readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort();
for(const file of files(web)){
 const key=relative(web,file);
 if(/^(license|notice|credits|attribution)/i.test(basename(file))||key.startsWith('licenses\\'))cpSync(file,join(content,'notices',key));
}
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
if(qa){
 copyFileSync('scripts/steam/play-local.cmd',join(root,'play-local.cmd'));
}else{
 const registry=join(process.env.CARGO_HOME||join(homedir(),'.cargo'),'registry','src');
 const version=readFileSync('src-tauri/Cargo.lock','utf8').match(/name = "steamworks-sys"\s+version = "([^"]+)"/)[1];
 const dll=readdirSync(registry).map(id=>join(registry,id,'steamworks-sys-'+version,'lib/steam/redistributable_bin/win64/steam_api64.dll')).find(p=>existsSync(p));
 if(!dll)throw Error('Steamworks x64 redistributable missing');
 copyFileSync(dll,join(content,'steam_api64.dll'));
 const runtime=files(join(process.env.LOCALAPPDATA,'tauri','x64')).filter(p=>p.endsWith('MicrosoftEdgeWebView2RuntimeInstallerX64.exe')).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs)[0];
 if(!runtime)throw Error('Microsoft WebView2 Evergreen x64 standalone installer missing');
 const ps=join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0');
 const sig=spawnSync(join(ps,'powershell.exe'),['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; $s=Get-AuthenticodeSignature -LiteralPath $env:SF_RUNTIME; if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch 'CN=Microsoft Corporation,'){exit 1}"],{env:{...process.env,PSModulePath:join(ps,'Modules'),SF_RUNTIME:runtime}});
 if(sig.status!==0)throw Error('WebView2 signature check failed '+sig.stderr);
 cpSync(runtime,join(content,'runtime','WebView2.exe'));
 copyFileSync('scripts/steam/install.vdf',join(content,'install.vdf'));
 const vdf=readFileSync('scripts/steam/app.vdf','utf8');
 writeFileSync(join(root,'app.vdf'),candidate?vdf:vdf.replaceAll('APP_ID',app).replaceAll('DEPOT_ID',depot));
}
const manifest={kind:qa?'sandbox':candidate?'unconfigured':'steam',appId:qa||candidate?null:app,depotId:qa||candidate?null:depot,git:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:!!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),created:new Date().toISOString(),files:files(content).map(file=>({file:relative(content,file).replaceAll('\\','/'),bytes:statSync(file).size,sha256:digest(file)}))};
writeFileSync(join(root,'manifest.json'),JSON.stringify(manifest,null,2));
console.log('Staged',root,manifest.files.length,manifest.files.reduce((s,f)=>s+f.bytes,0),'bytes. No upload.');
