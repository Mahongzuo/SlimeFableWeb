import {build} from 'esbuild'
import fs from 'node:fs'
const dir='qa/evidence/invasion'
fs.mkdirSync(dir,{recursive:true})
const guide=process.argv.includes('gull'),world=process.argv.includes('world')
const ids=guide?['gull']:['mantis','io','jinan','hopper','moth','skink','spark','jelly','fish']
const names=guide?['引路海鸥 · Harbour Gull']:['翡翠镰螳 · Jade Mantis','熔脊晶兽 · Caldera','碧泉荷蛟 · Lotus Wyrm','芦叶跳虫 · Reed Hopper','露光飞蛾 · Dew Moth','炭壳幼蜥 · Ember Skink','浮晶虫 · Prism','莲灯水母 · Lotus Bell','碧鳞跳鱼 · Jade Fin']
if(world){
  const rows=fs.readFileSync('scripts/invasion/designs.txt','utf8').trim().split(/\r?\n/).slice(1)
  const roster=fs.readFileSync('tasks/cards/invasion/roster.md','utf8').split('```')
  for(const [i,line] of rows.entries()){
    const id=line.split(' ')[0]
    const row=i<76?roster[1].split('\n').find(x=>x.startsWith(id+' ')):roster[3].trim().split(/\r?\n/)[i-70]
    ids.push(id);names.push(row.split(' ')[1]+' · '+line.split(' ').slice(8).join(' ').split('/')[0])
  }
  for(const line of fs.readFileSync('scripts/invasion/visitors.txt','utf8').trim().split(/\r?\n/).slice(1)){
    const f=line.split(' ');ids.push(f[0]);names.push(f[9]+' · '+f.slice(13).join(' ').split('/')[0])
  }
  fs.mkdirSync(dir+'/library',{recursive:true})
  for(const id of ids){
    const file='public/models/invasion/'+id+'.glb'
    if(fs.existsSync(file))fs.writeFileSync(dir+'/library/'+id+'.js','window.specimen("'+id+'","'+fs.readFileSync(file).toString('base64')+'")')
  }
}
const src=(world?'':ids.map(id=>'import '+id+' from "./public/models/invasion/'+id+'.glb";').join('\n'))+`
import {CreatureActor,turntable} from './src/invasion/actor'
const models={${world?'':ids.join(',')}}
let epoch=0
async function fetchBody(id){
  if(models[id])return models[id].buffer
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='library/'+id+'.js'
    script.onload=()=>{script.remove();resolve(models[id].buffer);delete models[id]}
    script.onerror=()=>{script.remove();reject(new Error('Missing '+id))}
    document.head.append(script)
  })
}
window.specimen=(id,data)=>{models[id]=Uint8Array.from(atob(data),c=>c.charCodeAt(0))}
const $=q=>document.querySelector(q)
let v,a,play=true,last=0
const sel=$('#species'),motion=$('#motion')
async function show(){
  if(v){v.dispose();$('canvas').replaceWith(document.createElement('canvas'));v=null}else a?.dispose();
  const req=++epoch,id=sel.value
  const data=await fetchBody(id)
  if(req!==epoch)return
  const next=a=new CreatureActor(id,data)
  await next.ready;if(next.dead)return
  v=turntable($('canvas'),a)
  if(a.id==='gull')Object.assign(v.view,{angle:.79,pitch:.43})
  motion.replaceChildren(...[...a.motions.keys()].map(k=>new Option(k,k)));motion.value='Idle'
  window.scrub=(name,t,angle=.65,head=false)=>{play=false;a.mixer.stopAllAction();motion.value=name;a.name="";a.action=undefined;a.play(name,true,0);a.mixer.setTime(t);v.view.angle=angle;v.view.head=head;v.draw()}
  window.actor=a;window.v=v;play=true
}
motion.onchange=()=>{a.play(motion.value);play=true;v.view.head=false}
if([...sel.options].some(o=>o.value===location.hash.slice(1)))sel.value=location.hash.slice(1)
sel.onchange=show;show()
$('#stop').onclick=()=>play=!play
$('#step').onclick=()=>{play=false;a.tick(1/30)}
for(const b of document.querySelectorAll('button[data-angle]'))b.onclick=()=>{v.view.angle=+b.dataset.angle;v.view.head=b.id==='head'}
function loop(t){if(v&&!a.dead&&a.action){if(play)a.tick(Math.min(.1,(t-last)/1000));v.draw();$('#time').textContent=a.name+'    '+a.action.time.toFixed(2)+' s'}last=t;requestAnimationFrame(loop)}requestAnimationFrame(loop)
`
const js=(await build({stdin:{contents:src,resolveDir:process.cwd()},loader:{'.glb':'binary'},bundle:true,write:false,minify:true})).outputFiles[0].text
fs.writeFileSync(dir+(guide?'/gull.html':world?'/world.html':'/index.html'),`<!doctype html><meta charset="utf-8"><title>${guide?'引路海鸥':'万灵入侵'} · 动作图册</title><style>body{margin:0;background:#101f27;color:#f3dfa9;font:16px system-ui}header,footer{height:10vh;display:flex;align-items:center;justify-content:space-evenly;gap:4px;flex-wrap:wrap}canvas{display:block;background:radial-gradient(ellipse at 50% 42%,#f0ebdd,#a6b6ae 58%,#637e83);width:100%;height:80vh;touch-action:none}button,select{font:inherit;padding:.45em .8em;background:#203a44;border:1px solid #627d7d;border-radius:5px;color:#fff}strong{letter-spacing:4px}</style><header><strong>${guide?'凝露港　 /　 HARBOUR':world?'万灵入侵　 /　 119':'万灵入侵　 /　 01 — 09'}</strong><select id="species">${ids.map((id,i)=>'<option value="'+id+'">'+names[i]+'</option>').join('')}</select><select id="motion"></select><span id="time"></span></header><canvas></canvas><footer><button data-angle="0">正面 Front</button><button data-angle="1.57">侧面 Side</button><button data-angle="3.14">背面 Back</button><button data-angle=".35" id="head">特写 Detail</button><button id="stop">播放 / 暂停 · Play / Pause</button><button id="step">+1 帧 · Frame</button></footer><script>${js.replaceAll('</script','<\\/script')}</script>`)

