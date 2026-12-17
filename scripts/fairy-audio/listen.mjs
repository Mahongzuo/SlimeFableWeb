// Serve only the listening room, its sampler and the ten long-form recordings.
import {createServer} from 'node:http';
import {statSync,createReadStream} from 'node:fs';
const files=new Map([
  ['/',new URL('../../qa/evidence/fairy-audio/index.html',import.meta.url)],
  ['/storybook.mp3',new URL('../../qa/evidence/fairy-audio/storybook.mp3',import.meta.url)]
]);
for(const id of 'palace cliff flight woods field garden night prop wake under'.split(' ')){
  const path='/public/audio/fairy/'+id+(['palace','cliff','flight'].includes(id)?'.mp3':'.ogg');
  files.set(path,new URL('../..'+path,import.meta.url));
}
const server=createServer((req,res)=>{
  const file=files.get(req.url);
  if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404).end();return;}
  const size=statSync(file).size,range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  const start=Number(range?.[1]||0),end=Math.min(size-1,Number(range?.[2]||size-1));
  if(start>end){res.writeHead(416).end();return;}
  const content=file.pathname.endsWith('.mp3')?'audio/mpeg':file.pathname.endsWith('.ogg')?'audio/ogg':'text/html; charset=utf-8';
  if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  res.writeHead(range?206:200,{'Content-Type':content,'Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-cache'});
  if(req.method==='HEAD'){res.end();return;}
  createReadStream(file,{start,end}).pipe(res);
});
const port=Number(process.argv[2]||5196);
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'));
