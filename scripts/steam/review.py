"""Local review only. No HTTP, no credentials and no upload."""
from pathlib import Path as P
from html import escape
import json,csv,subprocess as sp,shutil
m=P('release/steam/masters')
audio=m/'audio'
a=P('release/steam/audit')
proof=P('qa/evidence/steam/rights')
def load(p):return json.loads(p.read_bytes())
s=load(a/'summary.json')
tracks=load(audio/'islands.json')
edits=load(audio/'edits.json')
rows=list(csv.DictReader((a/'rights.csv').open(encoding='utf-8-sig')))
def encode(f,target):
 if not target.exists() or f.stat().st_mtime>target.stat().st_mtime:
  sp.run(['ffmpeg','-y','-v','error','-i',str(f),'-map_metadata','-1','-b:a','256k',str(target)],check=True)
def player(file,title,note,download):
 return f'<article><span>{escape(note)}</span><h3>{escape(title)}</h3><audio preload="none" controls src="{file}"></audio><a download href="{download}">下载 MP3</a></article>'
intro=audio/'audition.wav'
encode(intro,audio/'audition.mp3')
tunes=''
for (k,v),title in zip(tracks.items(),['凝露港 · 清晨','沧阙岛 · 风过庭院','亚特兰蒂斯 · 潮下微光','四津岛 · 渡船']):
 key=v['master'];p=P('src/audio')/(k+'.m4a')
 dest=audio/(key+'.mp3');encode(p,dest)
 tunes+=player('../../../'+p.as_posix(),title,str(int(v['seconds']))+' s    /    '+str(v['lufs'])+' LUFS','audio/'+dest.name)
fx=''
movement={'jump-jelly':'起跳 · 新版','landing':'落地 · 软弹','ue-crawl':'移动 · 黏液滑行'}
for k,v in sorted(edits.items(),key=lambda pair:{'jump-jelly':0,'landing':1,'ue-crawl':2}.get(P(pair[0]).stem,3)):
 f=P('public')/k
 dest=audio/('play-'+f.stem+'.mp3');encode(f,dest)
 fx+=player('../../../'+f.as_posix(),movement.get(f.stem,f.stem),('环境' if 'environment' in k else '动作')+'   /   '+str(v['seconds'])+' s','audio/'+dest.name)
sea=''
for key,title in [('island','远海全景'),('beach','棕榈与岛礁'),('waterline','贴水观察'),('reef','珊瑚与礁石'),('reef-side','侧面光照'),('sandbar','浅滩')]:
 f=proof/('marine-models-'+key+'.jpg')
 if f.exists():sea+=f'<a href="../../../{f.as_posix()}"><img loading="lazy" alt="{title}" src="../../../{f.as_posix()}">{title}</a>'
fish=''.join('<figure><img loading="lazy" src="../../../'+f.as_posix()+'"><figcaption>'+escape(f.stem)+'</figcaption></figure>' for f in sorted(P('public/ocean/fish').glob('*.png')))
shutil.copy2('.cache/steam/reels/shore.mp4',m/'shore.mp4')
data=json.dumps([[r[k] for k in ['文件','结论','作者或来源','凭据或线索','AI','SHA256']] for r in rows],ensure_ascii=False).replace('<','\\u003c')
page="""<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>史莱姆寓言 · 岸与潮</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f3e9;color:#183d3b;font:15px/1.7 "Microsoft Yahei",system-ui}header{background:#103e3e;color:#fff8d9;padding:42px max(5%,(100% - 1190px)/2) 32px}main{max-width:1270px;margin:auto;padding:0 4% 90px}header a{color:#8ae1cb}nav{display:flex;flex-wrap:wrap;gap:6px 26px}h1,h2,h3{font-family:Georgia,"STSong",serif;margin:0;line-height:1.3}h1{font-size:clamp(32px,5vw,65px);margin:12px 0}h2{font-size:30px;padding:44px 0 16px}h3{font-size:20px;margin:6px 0 10px}a{color:#006956;text-underline-offset:4px}small,span{font:12px/1.7 Consolas,monospace;letter-spacing:.09em}header small{color:#f8c672}article,details{border-radius:14px;background:#fffdf5;padding:18px;min-width:0}details{margin-top:16px}summary{cursor:pointer;font-weight:bold}img,video{width:100%;border-radius:14px;display:block;margin-bottom:5px}audio{width:100%;height:38px}article a{font-size:12px}.grid,.pair,.fish{display:grid;gap:15px;grid-template-columns:repeat(auto-fit,minmax(min(100%,275px),1fr));margin:14px 0}.pair{grid-template-columns:1.5fr 1fr;align-items:center}.fish{grid-template-columns:repeat(auto-fit,minmax(118px,1fr))}figure{margin:0;text-align:center;font-size:12px}.fish img{background:#dceee5}input,select,button{font:inherit;border:1px solid #a9c6ba;border-radius:10px;background:white;padding:9px 12px;max-width:100%;color:inherit}input{width:min(100%,430px)}button{cursor:pointer}#list{margin:14px 0}section{padding:14px 0;border-bottom:1px solid #d1d8cc;overflow-wrap:anywhere}section b{background:#d4ece1;padding:3px 7px;display:inline-block;margin-right:8px}section[data-state="需补证"] b{background:#f6d3bb}code{font-size:12px;color:#56736e}p{max-width:80ch}button:disabled{opacity:.4}@media(max-width:760px){.pair{grid-template-columns:1fr}input,select{margin-bottom:6px}}
</style><header><small>SLIMEFABLE　 /　 ART &amp; SOUND　 /　 01</small><h1>岸与潮　<span>素材验收室</span></h1><p>网页版与 Windows 共用　·　内部验收，暂缓发行</p><nav><a href="#water">池塘</a><a href="#sea">远海</a><a href="#fish">钓鱼</a><a href="#music">音乐与音效</a><a href="#rights">逐项查证</a><a href="../store/index.html">商店审片</a></nav></header><main>
<h2 id=water>01　水岸生灵</h2><div class=pair><a href=pond.html><img src="../../../qa/evidence/steam/rights/pond-0.jpg" alt="水岸生灵图集"></a><article><span>16 MODELS　/　02 WINGS</span><h3>观察游姿、花纹与轮廓</h3><p>青蛙与蝾螈保留独立骨架和动作。打开动态展台后，用滑块看背侧与正面，可暂停观察。</p><a href=pond.html>打开 3D 展台 ↗</a>　<a href="pond/">Blender 工程</a></article></div>
<h2 id=sea>02　外海的浅滩</h2><div class=grid>"""+sea+"""</div><a href="sea/">海岸模型工程</a>
<h2 id=fish>03　柳岸垂钓</h2><div class=pair><video controls muted playsinline preload=metadata src=shore.mp4></video><p><img src="../../../qa/evidence/steam/rights/otter.png" style="max-width:188px;margin:auto" alt="抱贝的水獭">按 F 抛竿，等红色感叹号再按 F 提竿。看浮漂旁的提示按住或松开，圆环填满即可收鱼。片段从收线后段开始，无声。</p></div><details><summary>展开鱼类图鉴</summary><div class=fish>"""+fish+"""</div></details>
<h2 id=music>04　岛屿与风声</h2><p>前四首为岛屿配乐，播放器直接读取游戏内文件。下方可连续听动作与环境音节选，也可展开逐条试听。</p><div class=grid>"""+tunes+"""</div>"""+player('audio/audition.wav','听一段声音剪辑','27 CUES　/　声音节选','audio/audition.mp3')+"""<details><summary>逐条试听 27 个音效</summary><div class=grid>"""+fx+"""</div></details>
<h2 id=rights>05　来源与使用条件</h2><p>共 """+str(s['files'])+""" 项，其中 """+str(s['pending'])+""" 项标为需补证或核对衍生。计数含工作文件、衍生图和实录，不能据此认定侵权。制作记录只能说明来源。</p><p><a href="../audit/rights.csv">完整清单</a>　<a href="../audit/shot-sources.csv">镜头表</a>　<a href="../../../docs/steam/rights.md">核对说明</a></p><input id=query placeholder="文件名、作者、模型、许可或 SHA256" aria-label="搜索来源"> <select id=status aria-label="筛选状态"><option value="">全部状态</option></select> <button id=clear>清空</button><div id=list></div><button id=back>上一页</button> <span id=count></span> <button id=next>下一页</button>
<script>const rows="""+data+""",get=id=>document.getElementById(id),q=get('query'),state=get('status');let n=0;for(let v of new Set(rows.map(r=>r[1])))state.add(new Option(v,v));function render(){let a=rows.filter(r=>(!state.value||r[1]===state.value)&&r.join(' ').toLowerCase().includes(q.value.trim().toLowerCase()));get('list').replaceChildren();for(let r of a.slice(n,n+15)){const e=document.createElement('section');e.dataset.state=r[1];for(let [tag,t] of [['b',r[1]],['strong',r[0]],['div',[r[2],r[4]].filter(Boolean).join(' · ')],['div',r[3]],['code',r[5]]]){let x=document.createElement(tag);x.textContent=t;e.append(x)}get('list').append(e)}get('count').textContent=(a.length?n+1:0)+' – '+Math.min(n+15,a.length)+' / '+a.length;get('back').disabled=!n;get('next').disabled=n+15>=a.length}q.oninput=state.onchange=()=>{n=0;render()};get('clear').onclick=()=>{q.value=state.value='';n=0;render()};for(let [id,k] of [['next',15],['back',-15]])get(id).onclick=()=>{n+=k;render();q.scrollIntoView()};document.addEventListener('play',e=>{for(let p of document.querySelectorAll('video,audio'))if(p!==e.target)p.pause()},true);render()</script></main></html>"""
(m/'index.html').write_text(page,encoding='utf8')
