import http from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const variant=process.argv.find(arg=>arg.startsWith('--variant='))?.slice(10);
if(variant&&!['slim','original'].includes(variant))throw Error('Invalid model build variant');
const root=resolve(fileURLToPath(new URL(variant?'../.cache/model-pack/'+variant+'/':'../dist/',import.meta.url)));
let port=Number(process.argv.find(arg=>arg.startsWith('--port='))?.slice(7)??process.env.SLIME_PORT??5180),attempts=0;const host='127.0.0.1';
const mime={'.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server=http.createServer(async(req,res)=>{try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(req.method==='POST'&&path==='/__qa/report'){if(req.headers.origin!==`http://${host}:${port}`||!String(req.headers['content-type']).includes('application/json')){res.writeHead(403);res.end();return}let body='';for await(const chunk of req){body+=chunk;if(body.length>400000){res.writeHead(413);res.end();return}}const report=JSON.parse(body);if(!['smoke','soak'].includes(report.mode)){res.writeHead(400);res.end();return}const directory=resolve(root,'../qa');await mkdir(directory,{recursive:true});await writeFile(resolve(directory,'browser-'+report.mode+'.json'),JSON.stringify(report,null,2));res.writeHead(200);res.end('saved');return}if(req.method==='POST'&&path==='/__qa/shot'){if(req.headers.origin!==`http://${host}:${port}`){res.writeHead(403);res.end();return}const name=String(new URL(req.url,'http://localhost').searchParams.get('name')||'shot').replace(/[^a-z0-9_-]/gi,'').slice(0,60)||'shot';let body='';for await(const chunk of req){body+=chunk;if(body.length>16e6){res.writeHead(413);res.end();return}}const m=/^data:image\/(png|jpeg);base64,(.+)$/.exec(body);if(!m){res.writeHead(400);res.end();return}const directory=resolve(root,'../qa/shots');await mkdir(directory,{recursive:true});await writeFile(resolve(directory,name+(m[1]==='png'?'.png':'.jpg')),Buffer.from(m[2],'base64'));res.writeHead(200);res.end('saved');return}
let file=resolve(root,'.'+path);if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
if((await stat(file)).isDirectory())file=resolve(file,'index.html');
const body=await readFile(file),type=mime[extname(file)]??'application/octet-stream';
const headers={'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'};
// Audio elements need byte ranges to resume a song after a battle or a trip.
if(type.startsWith('audio/')){
  headers['Accept-Ranges']='bytes';
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range??'');
  if(range&&(range[1]||range[2])){
    const start=range[1]?Number(range[1]):Math.max(0,body.length-Number(range[2]));
    const end=range[1]&&range[2]?Math.min(body.length-1,Number(range[2])):body.length-1;
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+body.length});res.end();return;}
    res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+body.length,'Content-Length':end-start+1});
    res.end(body.subarray(start,end+1));return;
  }
}
res.writeHead(200,{...headers,'Content-Length':body.length});res.end(body)}catch{res.writeHead(404);res.end('Not found')}});
server.on('error',err=>{if(err.code==='EADDRINUSE'&&!process.argv.some(arg=>arg.startsWith('--port='))&&attempts++<10){port++;server.listen(port,host)}else{console.error(err.message);process.exitCode=1}});
server.listen(port,host,()=>{const url=`http://${host}:${port}/`;console.log('SlimeFable Web: '+url+'\nKeep this window open. Ctrl+C stops the local server.');if(process.argv.includes('--open')&&process.platform==='win32'){spawn('explorer.exe',[url],{stdio:'ignore',windowsHide:true}).unref()}});
