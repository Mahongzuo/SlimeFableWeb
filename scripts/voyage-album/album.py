"""Offline album, download links and portable MP3 edition."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
import json
from html import escape
import hashlib
root=Path(__file__).resolve().parents[2]
folder=root/'qa/evidence/voyage-album'
book=json.loads(Path(__file__).with_name('scorebook.json').read_text(encoding='utf8'))
levels={r['file']:r for r in json.loads((folder/'levels.json').read_text())}
labels=['群岛','田园花野','东方山水','沧海丝路','极境幻梦','炽焰岩星','星环深空']
colors=['#a7deda','#efce80','#acdcb9','#a1cbe9','#d2c1ee','#f5b294','#b7c2ff']
def stamp(sec):
    m,s=divmod(round(sec),60)
    return f'{m}:{s:02}'
def album(portable):
    filters=''.join(f'<button data-kind="{i}">{k}</button>' for i,k in enumerate(labels))
    tracks=[]
    for p in book:
        group=p['cluster']+1
        for t in p['tracks']:
            n=t['file']
            title=p['name']+' · '+t['title']
            duration=stamp(levels[n]['duration'])
            ext='mp3' if portable else 'wav'
            formats=['mp3'] if portable else ['wav','mp3']
            links=''.join(f'<a download="{title}.{fmt}" href="{n}.{fmt}">{fmt.upper()}</a>' for fmt in formats)
            tracks.append(f"""<article data-group="{group}" style="--tint:{colors[group]}">
<small>{labels[group]}　/　{p['name']} <span>{duration}</span></small>
<h2>{t['title']}</h2>
<audio preload="none" controls src="{n}.{ext}" aria-label="{title}"></audio>
<footer>{links}</footer></article>""")
    template="""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>岛屿与星光 · SlimeFable</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#0f2132;color:#f5f0e3;font:16px/1.6 system-ui,"Microsoft YaHei",sans-serif}
header,main,nav,aside{max-width:1130px;margin:auto;padding:0 22px}
header{padding-top:48px;padding-bottom:20px;position:relative;overflow:hidden}
header svg{position:absolute;right:4%;top:15px;width:min(36%,360px);z-index:-1}
h1{font:normal clamp(36px,5vw,58px)/1.3 Georgia,SimSun,serif;letter-spacing:.1em;margin:12px 0}
header small{letter-spacing:.24em;color:#94d7cd}p{color:#c0d4db;margin:0}
nav{position:sticky;top:0;background:#0f2132f7;z-index:2;padding-block:12px;display:flex;flex-wrap:wrap;gap:7px}
button,input,a{border:1px solid #446075;background:#162d41;color:#dee8ed;padding:6px 12px;border-radius:18px;font:inherit;font-size:14px;cursor:pointer;text-decoration:none}
input{width:155px;cursor:text}input::placeholder{color:#b8cbd4}button[aria-pressed=true],button:hover,a:hover{background:#9fe0d3;color:#112f35}
aside{display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:#aec8d5;margin:12px auto 20px;font-size:14px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:14px;padding-bottom:60px}
article{padding:20px 18px;border-radius:16px;border:1px solid #314759;background:linear-gradient(135deg,color-mix(in srgb,var(--tint) 10%,#112438),#142a3f)}
article.active{border-color:var(--tint)}article small,article a{color:var(--tint)}article span{float:right;font-variant-numeric:tabular-nums}
h2{font-size:21px;letter-spacing:.08em;margin:10px 0 14px}audio{width:100%;height:35px}
footer{display:flex;gap:10px;margin-top:12px}footer a{padding:3px 14px;font-size:12px}
@media(max-width:620px){header{padding-top:25px}header svg{opacity:.45}nav{position:static}}
</style>
<header><svg viewBox="0 0 340 200" aria-hidden="true">
<defs><linearGradient id="sea" x2=".7" y2="1"><stop stop-color="#eed294"/><stop offset="1" stop-color="#48a3b3"/></linearGradient></defs>
<circle cx="196" cy="95" r="72" fill="url(#sea)"/><path d="M122 101Q150 65 181 94T264 75L268 104Q238 143 199 118T127 132Z" fill="#f5eba6" opacity=".36"/>
<g fill="none" stroke="#c8eade" stroke-width="2" transform="rotate(-18 196 95)"><path d="M128 74C-64 95 59 125 196 125S443 98 264 74"/><path opacity=".6" d="M121 83C-8 98 89 115 196 115S395 98 269 83"/></g>
<path fill="#ffedbc" d="M74 32l3 11 11 3-11 3-3 11-3-11-11-3 11-3zM300 88l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
</svg><small>SLIMEFABLE　 /　 ORIGINAL SCORE</small><h1>岛屿与星光</h1>
<p>5 座外岛　·　30 颗星球　·　70 首纯音乐</p></header>
<nav><button data-kind="all" aria-pressed="true">全部</button>FILTERS<input type="search" placeholder="搜索地点或曲名" aria-label="搜索地点或曲名"></nav>
<aside><span id="count"></span><button id="play">播放所选</button><button id="next">下一首</button><label><input style="width:auto" type="checkbox" id="auto" checked> 连续播放</label><span id="now" aria-live="polite"></span></aside>
<main>TRACKS</main>
<script>
const cards=[...document.querySelectorAll('article')],find=s=>document.querySelector(s);
let current,kind='all';
const visible=()=>cards.filter(x=>!x.hidden);
function filter(){
 const query=find('input[type=search]').value.trim();
 for(const c of cards)c.hidden=(kind!=='all'&&c.dataset.group!==kind)||!c.textContent.includes(query);
 find('#count').textContent=visible().length+' 首';
 for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
}
for(const b of document.querySelectorAll('[data-kind]'))b.onclick=()=>{kind=b.dataset.kind;filter()};
find('input[type=search]').oninput=filter;
function start(c){if(!c)return;const a=c.querySelector('audio');a.play().catch(()=>find('#now').textContent='音频未能打开，请确认文件与试听页在同一目录。')}
function next(){const v=visible();start(v[(v.indexOf(current)+1)%v.length])}
find('#play').onclick=()=>start(visible()[0]);find('#next').onclick=next;
for(const c of cards){
 const a=c.querySelector('audio');
 a.onplay=()=>{if(current&&current!==c){current.querySelector('audio').pause();current.classList.remove('active')}
 current=c;c.classList.add('active');find('#now').textContent=a.getAttribute('aria-label')};
 a.onended=()=>{if(find('#auto').checked&&current===c)next()};
}
filter()
</script></html>"""
    return template.replace('FILTERS',filters).replace('TRACKS',''.join(tracks))

(folder/'index.html').write_text(album(False),encoding='utf8')
with ZipFile(folder/'SlimeFable-Voyage-MP3.zip','w',ZIP_STORED,allowZip64=True) as z:
    z.writestr('index.html',album(True))
    for name in levels:
        z.write(folder/(name+'.mp3'),name+'.mp3')
with ZipFile(folder/'SlimeFable-Voyage-MP3.zip') as z:
    assert len(z.namelist())==71 and z.testzip() is None
print('tracks',len(levels),'total',sum(v['duration'] for v in levels.values()))
