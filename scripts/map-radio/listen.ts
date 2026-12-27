// Local-only listening page. No tracks are duplicated in the production build.
import {readFileSync,writeFileSync} from 'node:fs';
import {playlist} from '../../src/audio/map-radio';
import {clusters} from '../../src/star/catalog';

const rows:Record<string,readonly string[]>={};
const home=JSON.parse(readFileSync('qa/evidence/home-duet/masters.json','utf8'));
rows['凝露港']=home.map((v:{file:string})=>v.file);
const islands={cangque:'沧阙岛',atlantis:'亚特兰蒂斯','four-harbors':'四津岛',palace:'水晶宫岛',cliff:'悬崖城堡岛',flight:'水上飞机',ocean:'远洋',deep:'潜水',stars:'星际航行',story:'故事',grove:'小游戏',pursuit:'战斗',tempest:'首领战',atlas:'地图册'};
for(const [key,name] of Object.entries(islands))rows[name]=playlist(key as keyof typeof islands);
for(const m of readFileSync('docs/world-atlas/regions.md','utf8').matchAll(/\|([^|]+) · .world-slices\/vol\d+\/([\w-]+)/g)){
  rows[m[1]]=playlist('atlas',m[2]);
}
clusters.forEach((name,i)=>rows[name+'星群']=playlist('stars',i+'/'));
const levels=JSON.parse(readFileSync('qa/evidence/map-radio/levels.json','utf8'));
writeFileSync('qa/evidence/map-radio/index.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><title>SlimeFable · 群岛留声室</title>
<style>
body{margin:0;background:#112833;color:#fff5e3;font:16px/1.6 system-ui}main{max-width:950px;margin:auto;padding:24px}
header{position:sticky;top:0;background:#112833f5;padding:12px 0 18px;border-bottom:1px solid #4d6a6d}
h1{font-size:26px;margin:0}p{color:#abc8c4;margin:.6em 0}small{color:#f8c679}audio{width:100%;margin-top:8px}
button,select{cursor:pointer;border:1px solid #52737b;background:#20424c;color:inherit;padding:10px 15px;border-radius:14px;margin:4px 4px 4px 0;font:inherit}
button:hover,.active{background:#f8c679;color:#192f39}#list{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:5px}
#list button{text-align:left}h2{font-size:18px;margin:16px 0 5px}strong{color:#8ce7d4}
</style><main><header><small>SLIMEFABLE　 /　 AUDIO</small><h1>群岛留声室</h1>
<p><a style="color:#8ce7d4" href="../voyage-album/index.html">试听 70 首外岛和星球专属配乐</a>　下方保留旧版轮换曲库与三位角色的动作音。</p>
<strong id="title">选择下方曲目即可试听</strong><audio controls id="deck" preload="none"></audio>
<button id="body">三人脚步、起落与糯糯战斗</button><button id="next">随机下一首</button>
</header><h2>按场景试听</h2><select id="scene"><option>全部新曲</option></select>
<p id="info"></p><section id="list"></section></main>
<script>
const home=${JSON.stringify(home)}, rows=${JSON.stringify(rows)}, levels=${JSON.stringify(levels)};
const $=id=>document.getElementById(id),deck=$('deck'),select=$('scene');
let names=[],last='';
for(const name in rows)select.add(new Option(name,name));
function play(name){
 last=name;$('title').textContent=name?name+'　·　'+Object.keys(rows).filter(x=>rows[x].includes(name)).join(' / '):'菲比 → 糯糯 → 妮儿 → 糯糯普攻、重击与 E、R、Q';
 const track=home.find(v=>v.file===name);deck.volume=track?10**(track.trim/20):1;
 deck.src=track?'../../../src/audio/'+name:name?'../../../public/audio/variations/'+name+'.ogg':'../form-foley/performers.wav';deck.play();
 for(const b of $('list').children)b.classList.toggle('active',b.dataset.id===name);
}
function fill(){
 names=rows[select.value]||levels.map(v=>v.file);
 $('list').replaceChildren();$('info').textContent=names.length+' 首可试听';
 for(const name of names){
 const b=document.createElement('button');b.dataset.id=name;
 b.textContent='▶　'+name+'　'+Math.round((home.find(v=>v.file===name)??levels.find(v=>v.file===name)).seconds)+'s';
 b.onclick=()=>play(name);$('list').append(b)}
}
$('body').onclick=()=>play('');select.onchange=fill;
$('next').onclick=()=>{const a=names.filter(k=>k!==last);play(a[Math.floor(Math.random()*a.length)])};
deck.onended=()=>{if(!last)return;if(select.value==='凝露港')play(names[(names.indexOf(last)+1)%names.length]);else $('next').click()};fill()
</script></html>`);
console.log(Object.keys(rows).length,'playlists');
