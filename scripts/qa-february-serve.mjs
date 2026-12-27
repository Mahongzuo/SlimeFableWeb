import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.ogg':'audio/ogg','.webp':'image/webp','.wasm':'application/wasm','.json':'application/json'};
http.createServer(async(req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 for(const folder of ['qa/evidence/february-overhaul/site','public']){
  const path=resolve(folder,'.'+name);
  if(!path.startsWith(resolve(folder)+sep))continue;
  try{
   const bytes=await readFile(path);
   res.writeHead(200,{'Content-Type':mime[extname(name)]??'application/octet-stream','Content-Length':bytes.length});
   return res.end(bytes);
  }catch{}
 }
 res.writeHead(404);res.end();
}).listen(5273,'127.0.0.1');
