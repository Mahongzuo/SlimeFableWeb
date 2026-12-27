// Build just the real level entry. Avoid publishing to dist while several builds run.
import {build,preview} from 'vite';
import {existsSync,createReadStream} from 'node:fs';
import {resolve,sep} from 'node:path';
const outDir='qa/evidence/june-overhaul/preview';
const config={configFile:false,build:{outDir,copyPublicDir:false,rollupOptions:{input:'level.html'}}};
if(process.argv.includes('--production')){
 const release='qa/evidence/june-overhaul/production-v2';
 await preview({configFile:false,build:{outDir:release},preview:{host:'127.0.0.1',port:5268,strictPort:true},plugins:[{
  name:'june-directory',configurePreviewServer(server){
   server.middlewares.use((req,res,next)=>{
    const path=req.url.split('?')[0];
    if(!/^\/june\/(index\.html|06\d\d-(?:\d+|defense|match|skirmish|rpg)(?:-en)?-(?:play|phone|low|far|finish)\.jpg)$/.test(path))return next();
    const file=resolve('qa/evidence/june-overhaul',path.slice(6));
    if(!existsSync(file))return next();
    res.setHeader('Content-Type',file.endsWith('.jpg')?'image/jpeg':'text/html; charset=utf-8');
    createReadStream(file).on('error',next).pipe(res);
   });
  }
 }]});
}
else if(process.argv.includes('--build'))await build(config);
else await preview({...config,preview:{host:'127.0.0.1',port:5267,strictPort:true},plugins:[{
 name:'public-assets',configurePreviewServer(server){
  server.middlewares.use((req,res,next)=>{
   const path=decodeURI(req.url.split('?')[0]),file=resolve('public','.'+path);
   if(!file.startsWith(resolve('public')+sep)||!existsSync(file)||!path.match(/\.(webp|png|jpg|ogg|m4a|svg|woff2|glb|wav|mp3)$/))return next();
   createReadStream(file).pipe(res);
  });
 }
}]});
