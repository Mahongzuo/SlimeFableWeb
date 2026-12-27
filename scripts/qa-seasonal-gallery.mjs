import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='qa/evidence/seasonal-wildlife';
mkdirSync(dir,{recursive:true});
const js=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';
import {guestModel} from './src/home/ecology/guest-model';
import {guests} from './src/home/ecology/guests';
import {FourBehavior} from './src/home/ecology/four-behavior';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
document.body.append(renderer.domElement);
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,40);
const sun=new T.DirectionalLight(0xfff3df,2.18);
sun.position.set(3,6,5);
const rim=new T.DirectionalLight(0xe1f9ff,2);rim.position.set(-3,2,-4);
scene.add(sun,rim,new T.HemisphereLight(0xfffaf7,0xfad8d3,1.64));
cam.layers.enable(1);
const list=guests.map((s,i)=>{
 const model=guestModel(s,false,i*.72);scene.add(model.root);model.root.visible=false;
 model.root.scale.setScalar(1);const b=new FourBehavior(s,{x:0,y:0,z:0},i);
 const btn=document.createElement('button');btn.textContent=s.name+' / '+s.english;btn.onclick=()=>show(i);
 document.querySelector('nav').append(btn);
 return {model,b,s,btn};
});
let idx=-1,spin=.79,height=.33,zoom=1,paused=false,time=1.2;
function show(i){idx=i;document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('sel',j===(i<0?0:i+2)))}
all.onclick=()=>show(-1);stopBtn.onclick=()=>{paused=!paused;stopBtn.textContent=paused?'继续 / Play':'暂停 / Pause'};
show(-1);
let start;
renderer.domElement.onpointerdown=e=>{start=[e.clientX,e.clientY]};
renderer.domElement.onpointerup=e=>{
 if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
 show(idx<0?Math.floor(4*e.clientY/renderer.domElement.height)*4+Math.floor(4*e.clientX/innerWidth):-1);
};
onpointermove=e=>{if(e.buttons){spin+=e.movementX*.013;height=Math.min(1.5,Math.max(-.4,height+e.movementY*.009))}};
onwheel=e=>zoom=Math.max(.55,Math.min(2,zoom-e.deltaY*.001));
window.render=(t,angle=spin,h=height)=>{
 const w=innerWidth,H=Math.max(100,innerHeight-document.querySelector('nav').offsetHeight);
 if(renderer.domElement.width!==w||renderer.domElement.height!==H)renderer.setSize(w,H);
 renderer.setScissorTest(true);
 list.forEach(({model,b,s,btn},i)=>{
  if(idx>=0&&idx!==i)return;
  const grid=idx<0?4:1,W=w/grid,Y=H/grid,x=idx<0?i%4*W:0,y=idx<0?(3-Math.floor(i/4))*Y:0;
  renderer.setScissor(x,y,W,Y);renderer.setViewport(x,y,W,Y);
  renderer.setClearColor([0x9abdb1,0x8bb9bd,0xd6b185,0x93abc5][i>>2]);
  const up=(s.id==='little-egret'||s.id==='mountain-hare')?.51:s.motion==='fly'?.15:.275;
  const radius=(s.motion==='fly'||s.id==='greylag-goose'?.86:.692)/zoom;
  const half=radius*Math.max(1,Y/W);cam.left=-half*W/Y;cam.right=-cam.left;cam.top=half;cam.bottom=-half;cam.updateProjectionMatrix();
  const tilt=s.id==='citrus-swallowtail'||s.id==='hawk-moth'?h+.59:h;
  cam.position.set(4*Math.sin(angle)*Math.cos(tilt),up+4*Math.sin(tilt),4*Math.cos(angle)*Math.cos(tilt));cam.lookAt(0,up,0);
  b.travel=t*s.length*.8;b.walk=.5+.5*Math.cos(t*1.7);b.beat=14*t;
  b.feed=Math.max(0,-Math.cos(t*1.7));b.look=Math.sin(t*1.7)*.36;b.airborne=s.motion==='fly'||s.id==='greylag-goose'?Math.min(1,Math.max(0,Math.sin(t*.93)*1.8)):0;
  b.alert=Math.max(0,Math.sin(t*2.1))**8;
  model.update(.016,t,true,b);model.root.visible=true;renderer.render(scene,cam);model.root.visible=false;
 });
};
let last=performance.now();
function frame(now){if(!paused)time+=(now-last)*.001;last=now;render(time);requestAnimationFrame(frame)}
if(!location.search)frame(last);else render(1.1);
`},write:false,bundle:true,minify:true});
writeFileSync(dir+'/index.html',`<!DOCTYPE html><meta charset="utf-8"><title>四季新客 · Seasonal visitors</title>
<style>body{margin:0;overflow:hidden;background:#173343;color:white;font:14px system-ui}nav{position:absolute;bottom:0;padding:8px;z-index:2;background:#102635c2}button{font:inherit;color:inherit;background:#ffffff14;border:none;margin:2px;border-radius:6px;padding:5px;cursor:pointer}button:hover,.sel{background:#33756c}nav{left:0;right:0;max-height:29vh;overflow:auto;text-align:center}canvas{display:block;touch-action:none;cursor:grab}</style>
<nav><button id="all">全部 / All</button><button id="stopBtn">暂停 / Pause</button>点击切换 · 拖动旋转 · 滚轮缩放 / Select · Drag to turn · Scroll to zoom<br></nav><script>${js.outputFiles[0].text.replaceAll('</script','<\\/script')}</script>`);
