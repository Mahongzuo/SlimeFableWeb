// Run with node --import tsx. The result opens directly from disk.
import fs from 'node:fs';
import {broods,visitors,designs} from '../../src/invasion/catalogue.ts';
import {places} from '../../src/invasion/places.ts';
const pilots={
 mantis:['翡翠镰螳','Jade Mantis','千叶风域','Leaf tempest'],io:['熔脊晶兽','Caldera Beast','火山坠星','Meteor shower'],jinan:['碧泉荷蛟','Lotus Wyrm','三叠泉潮','Triple tide'],
 hopper:['芦叶跳虫','Reed Hopper'],moth:['露光飞蛾','Dew Moth'],skink:['炭壳幼蜥','Ember Skink'],spark:['浮晶虫','Prism Beetle'],jelly:['莲灯水母','Lotus Bell'],fish:['碧鳞跳鱼','Jade Fin']
}
const title=k=>pilots[k]?.slice(0,2)??[designs[k].zh,designs[k].en]
const out='qa/evidence/invasion/'
const placesList=Object.keys(broods).slice(0,79)
const teams=Object.entries(visitors).map(([id,guest])=>[guest,id,0]).concat(placesList.map((k,i)=>[k,k,i<6?1:i<36?2:i<76?3:4]))
const icons=teams.map(([k,zone,group])=>{
 const capture=out+'library/'+k+'.webp'
 const file=fs.existsSync(capture)?capture:'public/models/invasion/'+k+'.webp'
 const image='data:image/webp;base64,'+fs.readFileSync(file).toString('base64')
 const d=designs[k],t=title(k)
 return {k,image,region:places[zone],group,name:t,animal:d?.body,attack:d?[d.attack,d.action]:pilots[k].slice(2),host:group?null:title(zone),scouts:broods[k].map(s=>[s,...title(s)]),shot:fs.existsSync(out+'survey-'+(k==='mantis'?'home':k)+'.jpg')?'survey-'+(k==='mantis'?'home':k)+'.jpg':''}
})
fs.writeFileSync(out+'field-guide.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>万灵入侵 · Wild incursions</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f1e7;color:#15333a;font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif}
header{background:#102e33;color:#fbf1ce;padding:30px max(calc(50vw - 612px),5%);border-bottom:3px solid #cba86b}
h1{margin:4px 0;font:600 clamp(26px,4vw,41px) / 1.3 Georgia,serif;letter-spacing:.06em}header span{color:#92c9be;font:600 12px system-ui;letter-spacing:.18em}
p{margin:6px 0 18px;color:#dbded3;max-width:820px}button,a{font:inherit;cursor:pointer;text-decoration:none}
header a,header button{border:1px solid #668986;color:#f4ddb0;border-radius:7px;display:inline-block;margin:2px 6px 2px 0;padding:6px 12px;background:#163c42}header button{float:right;margin-left:15px}
main{width:min(90%,1224px);margin:auto}
nav{display:flex;gap:7px;flex-wrap:wrap;align-items:center;padding:20px 0}
nav button,input{background:transparent;color:#224c4c;border:1px solid #bdc7bb;border-radius:7px;padding:7px 13px;font:inherit}
nav button[aria-pressed=true]{background:#1b554f;color:white}input{margin-left:auto;width:240px;min-width:180px;max-width:100%}
#grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(238px,100%),1fr));gap:18px;margin:0 0 30px}
article{background:#fffdf7;border:1px solid #dadccf;border-radius:15px;overflow:hidden;max-width:430px}
figure{margin:0;background:radial-gradient(ellipse at 50% 45%,#fff6d8,#92aeac);height:176px;display:grid;place-items:center;position:relative;overflow:hidden}
figure img{height:100%;position:absolute;object-fit:contain;max-width:100%;transition:transform .22s;transform:scale(1.05)}figure:hover img{transform:scale(1.115)}
figure small{position:absolute;top:9px;left:10px;color:#f6e9c6;background:#14363bd9;border-radius:5px;padding:2px 8px}
section{padding:15px 17px}h2{margin:4px 0 1px;font-size:20px}section small{color:#41756e;font-size:13px}article a{color:#11635a}section>div{font-size:13px;color:#60726e;margin-top:5px}
footer{display:flex;justify-content:space-between;border-top:1px solid #dae1da;margin-top:12px;padding-top:11px;font-weight:600}a:hover{text-decoration:underline}input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #d8904f}
@media(max-width:690px){input{width:100%}nav button{padding:6px 9px}header{padding-top:18px}figure{height:198px}}
</style>
<header><button id="lang">English</button><span>SLIMEFABLE　·　119</span><h1></h1><p></p>
<a href="visitors.mp4" id="movie"></a><a href="world.html" id="all"></a></header>
<main><nav><input type="search" id="find"></nav><div id="grid"></div></main>
<script>
const entries=${JSON.stringify(icons)}
const groups=[['远行访客','Visitors'],['主岛','Islands'],['星球','Planets'],['五卷地图','World atlas'],['外海','Offshore'],['全部主怪','All bosses']]
const families={mammal:['哺乳动物','Mammal'],reptile:['爬行动物','Reptile'],monster:['异兽','Monster'],person:['类人怪','Humanoid']}
let en=0,group=0
const $=id=>document.getElementById(id),t=(a,b)=>en?b:a
function paint(){
 document.documentElement.lang=en?'en':'zh-CN'
 $('lang').textContent=t('English','简体中文')
 document.querySelector('h1').textContent=t('万灵入侵 · 栖息地图册','Wild incursions · Field guide')
 document.querySelector('p').textContent=t('到地图预警点按 F 迎战，胜利后按 F 收服。16 位访客会在当地当天首胜后现身。再到原地切换对手，双方奖励单独结算。点击主怪或小怪名称查看动作。','Press F at a warning marker to fight, then F to tame. Visitors arrive after the first local victory each day. Switch opponents at the same site for separate rewards. Open a creature to inspect its animations.')
 $('movie').textContent=t('播放访客短片 · 48 秒','Visitor reel · 48 s')
 $('all').textContent=t('全部 119 种动作 →','All 119 animations →')
 const nav=document.querySelector('nav')
 nav.querySelectorAll('button').forEach(b=>b.remove())
 groups.forEach((pair,i)=>{
 const b=document.createElement('button');b.textContent=pair[en]+' · '+entries.filter(r=>i===5||r.group===i).length
 b.setAttribute('aria-pressed',i===group);b.onclick=()=>{group=i;$('find').value='';paint()};nav.insertBefore(b,$('find'))
 })
 $('find').placeholder=t('搜索地区、主怪、小怪','Search sites and creatures')
 show()
}
function show(){
 const q=$('find').value.trim().toLowerCase()
 const list=entries.filter(r=>q?[r.name,r.region,r.host,r.scouts,r.attack,r.animal].flat(2).join(' ').toLowerCase().includes(q):group===5||group===r.group)
 $('grid').innerHTML=list.map(r=>{
 const url='world.html#'+r.k
 return '<article><a href="'+url+'"><figure><img alt="'+r.name[en]+'" src="'+r.image+'"><small>'+(r.group?groups[r.group]:families[r.animal])[en]+'</small></figure></a><section><small>'+r.region[en]+'</small><h2><a href="'+url+'">'+r.name[en]+'</a></h2><div>'+r.attack[en]+'</div>'+(r.host?'<div>'+t('首胜条件 · ','First beat · ')+r.host[en]+'</div>':'')+'<div>'+r.scouts.map(s=>'<a href="world.html#'+s[0]+'">'+s[1+en]+'</a>').join('　/　')+'</div><footer><a href="'+url+'">'+t('查看动作 →','Animations →')+'</a>'+(r.shot?'<a href="'+r.shot+'">'+t('实机近景','In game')+'</a>':'')+'</footer></section></article>'
 }).join('')||t('没有匹配的物种','No matching species')
}
$('find').oninput=show;$('lang').onclick=()=>{en=1-en;paint()};paint()
</script></html>`)

