"""Render a local, network-independent gallery of the actual WebGL evidence."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/whale-post'
sites=json.loads((root/'src/whale-post/sites.json').read_text())
read=lambda k:json.loads((out/(k+'.json')).read_text('utf8'))
names=['万鸢原','萤火竹谷','烟雨茶乡','百戏草市','沉星花园','巨人的棋盘','水晶温室','潮汐竞技场','四海嘉年华','海风船坞','香料集市','云帆牧场']
notes=['把分身留在风闸上，循着三圈上升气流飞向龙绳。','白天读碎纸，夜里跟随萤群钻进树屋。','在茶园采叶、控火、揉捻，泡一杯能借来脚力的茶。','挑起彩球，穿过舞狮队旁的三重拱门。','陪小鳐潜过白石拱门，转动透镜唤醒星河。','走完六局棋，再让分身替你守住石桥。','调换花台启动次序，试试让花冠长过屋顶。','绕喷泉潜返，与自己的最佳路线竞速。','找齐四段钟声，在合拢的波纹里完成合奏。','沿货箱与白帆跳上船骨，冲下滑道入海。','赶在火候正好时翻锅，留意戴尖帽的客人。','把六只羊赶回家，乘热气球越过牧场。']
routes=read('routes')
cost=read('cost')
for i,s in enumerate(sites):
 s.update(name=names[i],note=notes[i],m=routes[i]['meters'],calls=cost['areas'][i]['calls'])
 del s['stops']
html="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>鲸歌与失落的邮局 · 三岛巡游</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#0b2630;color:#ffefd5;font:15px/1.6 system-ui,'Microsoft YaHei';max-width:1290px;padding:clamp(12px,3vw,44px)}header,nav,footer,.line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header,footer,.line{justify-content:space-between}h1,h2{font-family:serif;margin:.1em 0;letter-spacing:.06em}h1{font-size:clamp(23px,4vw,42px)}h2{font-size:26px}small,footer{color:#91c8bf;letter-spacing:.11em}a{color:#ffcc83;text-decoration:none}a:hover{text-decoration:underline}header{padding-bottom:16px;border-bottom:1px solid #31626a}button,.play{background:#143e48;color:inherit;border:1px solid #3d696a;border-radius:7px;padding:7px 14px;font:inherit;cursor:pointer}button:hover,button.on,.play{background:#ffd68d;color:#13363a}main{display:grid;grid-template-columns:190px minmax(0,1fr);gap:26px;margin:24px auto}aside button{width:100%;text-align:left;padding:7px 9px;margin:2px 0;border-color:transparent}aside small{display:block;margin:10px 0 5px}aside button b{font-size:11px;margin-right:9px;opacity:.55}figure{position:relative;margin:12px 0;border-radius:12px;overflow:hidden;aspect-ratio:1050/640;background:#061c26}figure img{display:block;width:100%;height:100%;object-fit:contain;position:absolute}#old{clip-path:inset(0 50% 0 0)}#bar{position:absolute;top:0;bottom:0;width:2px;background:white;left:50%;box-shadow:0 0 6px #123}#bar:after{content:'↔';position:absolute;top:48%;left:-19px;text-align:center;background:#fff;color:#124851;font-size:25px;border-radius:30px;width:40px}input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}p{color:#bfdfd8;margin:3px 0}footer{border-top:1px solid #31626a;margin-top:20px;padding-top:16px;font-size:12px}nav{gap:6px}nav button{padding:4px 10px;font-size:14px}summary{cursor:pointer;color:#ffd68d}details img{width:100%;border-radius:8px}details div{display:grid;grid-template-columns:1fr 1fr;gap:10px} @media(max-width:740px){main{display:block}aside{display:flex;overflow:auto;padding-bottom:14px}aside button{white-space:nowrap;width:auto}aside small{display:none}details div{display:block}}
</style>
<header><div><small>SLIMEFABLE　/　外海航行手记　·　12 站</small><h1>鲸歌与失落的邮局</h1></div><a class="play" href="http://127.0.0.1:5180/">进入本机游戏 ↗</a></header>
<main><aside></aside><article><div class="line"><h2></h2><small id="stats"></small></div><p id="caption"></p>
<figure><img id="fresh" alt="新增场景"><img id="old" alt="隐藏新增场景"><div id="bar"></div><input type="range" min="0" max="100" value="38" aria-label="左右拖动比较"></figure>
<nav></nav><p id="desc"></p></article></main>
<details><summary>查看故事终点和试玩记录　·　含剧透</summary><div id="ending"></div></details>
<footer>独立无头浏览器 · 路程为主锚点至灯笼的碰撞采样估值 · 绘制为区域主色通道估算
<a href="routes.json">路线记录</a><a href="cost.json">绘制统计</a><a href="help-after.jpg">F1 攻略</a><a href="journal-touch.jpg">英文手账</a></footer>
<script>
const sites=DATA,sel=s=>document.querySelector(s),buttons=[],modes=[],islands=['沧阙岛','亚特兰蒂斯','四津岛'];
let i=0,m=0;
const labels=['拖动对比','日间','夜间','游玩','贴地','俯瞰','触屏'],suffix=['after','after','night','after-player','after-low','after-sky','touch-player'];
function button(parent,t,fn){const b=document.createElement('button');b.innerHTML=t;b.onclick=fn;sel(parent).append(b);return b}
sites.forEach((s,j)=>{if(!(j%4)){let e=document.createElement('small');e.innerHTML='<a href="'+s.island+'-sites.png">'+islands[j/4]+' · 选址图 ↗</a>';sel('aside').append(e)}buttons.push(button('aside','<b>'+String(j+1).padStart(2,'0')+'</b>'+s.name,()=>{i=j;show()}))});
labels.forEach((t,j)=>modes.push(button('nav',t,()=>{m=j;show()})));
const input=sel('input');input.oninput=()=>{sel('#bar').style.left=input.value+'%';sel('#old').style.clipPath='inset(0 '+(100-input.value)+'% 0 0)'};
function show(){
 const s=sites[i];sel('h2').textContent=s.name;sel('#stats').textContent=islands[i>>2]+'　/　'+s.m+' 米　/　约 '+s.calls+' 次绘制';sel('#caption').textContent=s.note;
 sel('#fresh').src=s.id+'-'+suffix[m]+'.jpg';sel('#old').src=s.id+'-before.jpg';
 for(const n of [input,sel('#old'),sel('#bar')])n.style.display=m?'none':'block';
 buttons.forEach((b,j)=>b.classList.toggle('on',i===j));modes.forEach((b,j)=>b.classList.toggle('on',m===j));input.oninput();
 sel('#desc').textContent=m?'灯笼坐标　'+s.at.join(' , ')+'　·　面向 '+['−Z','+X','+Z','−X'][s.dir]:'拖动分界线。左侧隐藏新增区域模型，右侧为实机画面。两次拍摄间风、水与光照会变化。'
}
for(const name of ['kite-release','ray-bloom','bell-finale','post-sky','post-night','post-light'])sel('#ending').insertAdjacentHTML('beforeend','<a href="'+name+'.jpg"><img loading="lazy" alt="'+name+'" src="'+name+'.jpg"></a>');
show();
</script></html>"""
(out/'index.html').write_text(html.replace('DATA',json.dumps(sites,ensure_ascii=False)),'utf8')


# A second album compares the original playable release with the current art.
# Only paired captures share a slider. The tea close-up has a new camera.
art=html.replace('三岛巡游','三岛美术对照').replace('外海航行手记','三岛美术对照')
art=art.replace('隐藏新增场景','初版美术').replace('alt="新增场景"','alt="新版美术"')
art=art.replace('let i=0,m=0','let i=8,m=0').replace('value="38"','value="50"')
art=art.replace("sel('#old').src=s.id+'-before.jpg'", "sel('#old').src='art/initial/'+s.id+'-'+suffix[m]+'.jpg'")
art=art.replace("n.style.display=m?", "n.style.display=!(m===0||m===2||m===5)?")
art=art.replace("sel('#desc').textContent=m?", "sel('#desc').textContent=!(m===0||m===2||m===5)?")
art=art.replace("左侧隐藏新增区域模型，右侧为实机画面。两次拍摄间风、水与光照会变化。","左侧是初版，右侧是新版。日间、夜间和俯瞰均可拖动。两次实拍的风、水、灯光和动画相位可能不同。")
art=art.replace('拖动对比\',\'日间','日间对比\',\'新版全景')
art=art.replace('<a href="routes.json">路线记录</a>', '<a href="bell-detail.jpg">嘉年华近景</a><a href="bell-fabric.jpg">摊位细节</a>')
(out/'art.html').write_text(art.replace('DATA',json.dumps(sites,ensure_ascii=False)),'utf8')

