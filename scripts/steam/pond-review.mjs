import fs from 'node:fs';
import {build} from 'esbuild';
const out="release/steam/masters";
const resources=Object.fromEntries(fs.readdirSync('public/models/simpond').filter(x=>x.endsWith('.webp')||x.endsWith('.glb')).map(x=>['/models/simpond/'+x,'data:'+(x.endsWith('.glb')?'model/gltf-binary':'image/webp')+';base64,'+fs.readFileSync('public/models/simpond/'+x).toString('base64')]));
const source=`
import * as T from 'three'
import {spawnSimPondActor,pendingPondModels,SIMPOND_SPECIES} from './src/home/simpond-assets'
const files=window.files
T.DefaultLoadingManager.setURLModifier(url=>files[url]||url)
const canvas=document.querySelector('canvas')
const r=new T.WebGLRenderer({canvas,antialias:true})
r.setSize(1600,1040,false)
r.setScissorTest(true)
const camera=new T.OrthographicCamera(-.815,.815,.53,-.53,.01,12)
const scene=new T.Scene()
const sun=new T.DirectionalLight(0xfff3d7,2.12),back=new T.DirectionalLight(0xc0edff,1.65)
sun.position.set(2.6,5,3.5);back.position.set(-2,2,-3)
scene.add(sun,back,new T.HemisphereLight(0xd8f8ff,0xf1dcc5,1.54))
const names=['红白锦鲤','昭和锦鲤','彗星金鱼','金雅罗鱼','河鲈','蓝鳃太阳鱼','青蛙','蝾螈','红蜻蜓','蓝蜻蜓','水黾','豉甲','岸蟹','寄居蟹','螯虾','池螺']
let items='koi-kohaku koi-showa goldfish-comet golden-orfe perch bluegill common-frog smooth-newt dragonfly-darter dragonfly-emperor water-strider whirligig-beetle shore-crab hermit-crab crayfish-signal pond-snail'.split(' ')
const arr=items.map((id,i)=>{
 const spec=SIMPOND_SPECIES[id]
 const h=spawnSimPondActor(id,{layer:0,scale:(i===15?.81:.91)/spec.length})
 const tag=document.createElement('span');tag.textContent=names[i];document.querySelector('#labels').appendChild(tag)
 h.setAnim(i===6?'croak':'swim');return h
})
let last=0,pause=false,tilt=.12
const pose=t=>{
 const dt=Math.min(.045,(t-last)/1000);last=t
 for(let i=0;i<arr.length;i++){
 const h=arr[i]
 h.update(dt,5,i<6?.099:i===8||i===9?.65:.043)
 if(i===6)h.setAnim(t%5400<1800?'hop':t%5400<3600?'croak':'float')
 const x=i%4,y=3-Math.floor(i/4)
 r.setViewport(x*400,y*260,400,260);r.setScissor(x*400,y*260,400,260)
 r.setClearColor((x+y)%2?0xd7ebe6:0xe8f4eb)
 scene.add(h.group)
 const ph=1.1+tilt,el=i>7?.79:.27
 camera.position.set(3*Math.sin(ph)*Math.cos(el),3*Math.sin(el),3*Math.cos(ph)*Math.cos(el))
 camera.lookAt(0,0,0);r.render(scene,camera);scene.remove(h.group)
 }
}
function frame(t){if(!pause){tilt=t*.00036;pose(t)}requestAnimationFrame(frame)}
Promise.all(pendingPondModels()).then(()=>{window.ready=arr.every(h=>h.ready);pose(0);requestAnimationFrame(frame)})
window.view=(rot,t)=>{pause=true;tilt=rot;pose(t)}
document.querySelector('#toggle').onclick=()=>{pause=!pause}
document.querySelector('input').oninput=e=>window.view(+e.target.value,last)
`;
const code=await build({stdin:{contents:source,resolveDir:process.cwd()},write:false,bundle:true,format:'iife',minify:true,legalComments:'inline'})
fs.writeFileSync(out+'/pond.html',`<!doctype html><meta charset=utf-8><title>凝露港 · 水岸生灵</title><style>body{margin:2% auto;width:min(96%,1420px);background:#0d302f;color:linen;font:16px system-ui}main{position:relative;overflow:hidden;border-radius:20px}canvas{width:100%;display:block}#labels{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);pointer-events:none}span{align-self:end;padding:0 0 1% 4%;color:#254c4b;font-size:clamp(10px,1.2vw,17px)}button{padding:8px 12px;background:#d5f5da;color:#153832;border:none;border-radius:20px}input{vertical-align:middle;width:28%}</style><p><b>凝露港　/　水岸生灵</b>　<button id=toggle>暂停或继续</button>　拖动查看角度 <input type=range min=-3.14 max=3.14 step=.01 value=0></p><main><canvas></canvas><div id=labels></div></main><script>window.files=${JSON.stringify(resources)};${code.outputFiles[0].text.replaceAll('</script','<\\/script')}</script>`)
