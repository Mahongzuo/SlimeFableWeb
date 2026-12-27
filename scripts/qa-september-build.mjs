// Level-only bundle for testing while other local builds replace dist/.
import {build} from 'vite';
import {resolve} from 'node:path';
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {extname,sep} from 'node:path';
await build({
  configFile:false,
  logLevel:'warn',
  build:{
    target:'es2022',outDir:'.cache/september-levels',minify:false,
    copyPublicDir:false,reportCompressedSize:false,emptyOutDir:false,
    rollupOptions:{input:resolve('level.html')}
  }
});
if(process.argv.includes('--build-only'))process.exit(0);
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.ogg':'audio/ogg','.mp3':'audio/mpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
const roots=['.cache/september-levels','public','dist'].map(s=>resolve(s));
createServer((req,res)=>{
  let path;
  try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';}
  catch{res.writeHead(400).end();return;}
  for(const root of roots){
    const file=resolve(root,path);
    if(!file.startsWith(root+sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())continue;
    res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;
  }
  res.writeHead(404).end();
}).listen(29779,'127.0.0.1',()=>console.log('September levels ready'));
