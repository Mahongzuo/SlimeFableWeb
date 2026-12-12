"""Write an offline portrait index with regional model views and playable links."""
import html,json,re
from pathlib import Path

root=Path(__file__).resolve().parents[1]
out=root/"qa/evidence/atlas-people"
roster=json.loads((root/"content/people/atlas/profiles.json").read_text(encoding="utf-8"))
meta={}
for file in (root/"src/world-atlas/series/world-slices").glob("*/regions/*/region.ts"):
    match=re.search(r'"id":"world-slices/vol(\d+)/([\w-]+)","n":\d+,"i":\d+,"zh":"([^"]+)"',file.read_text(encoding="utf-8"))
    if match:
        n,slug,title=match.groups()
        meta[slug]=(int(n),title)
volumes={3:"中国八城",5:"美国八城",1:"经典八国",2:"八国地标",4:"世界八景"}
page=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>五卷人物寻访</title>
<style>*{box-sizing:border-box}body{background:#f4efe3;color:#302c26;max-width:1120px;padding:24px;margin:auto;font-family:system-ui,sans-serif}h1,h2,h3{font-family:serif}h1{font-size:2.5em}h2{padding-top:1em;border-top:1px solid #bbab93}a{color:#315f59}nav,header,.actions{display:flex;align-items:baseline;gap:16px;flex-wrap:wrap}.portraits{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px}article img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:4px}article small{display:block;min-height:2.8em}article h4{margin:5px 0}header h3{margin-bottom:10px}.actions{gap:9px;font-size:.84em}section{margin:1.4em 0}nav{padding-bottom:10px}</style>
<h1>五卷人物寻访</h1><p>点肖像可查看大图，每个地区附游戏入口、五人模型正侧面对照与交谈实景。</p><nav>''']
for n,title in volumes.items():
    page.append(f'<a href="#vol{n}">{title}</a>')
page.append('</nav>')
for n,volume in volumes.items():
    page.append(f'<h2 id="vol{n}">{volume}</h2>')
    for region in dict.fromkeys(p['region'] for p in roster):
        v,label=meta[region]
        if v!=n:continue
        page.append(f'<section><header><h3>{label}</h3><a href="http://127.0.0.1:5180/?city={region}">进入游戏</a><a href="models/{region}.jpg">查看模型正侧面</a></header><div class="portraits">')
        for p in (p for p in roster if p['region']==region):
            key=p['id']; title=html.escape(p['zh']); en=html.escape(p['en'])
            image=f'../../../content/people/atlas/portraits/{key}.webp'
            page.append(f'<article><a href="{image}"><img loading="lazy" src="{image}" alt="{title}"></a><h4>{title}</h4><small lang="en">{en}</small><div class="actions"><a href="{key}-scene.jpg">场景</a><a href="{key}-dialogue.jpg">对话</a></div></article>')
        page.append('</div></section>')
(out/'index.html').write_text('\n'.join(page)+'</html>',encoding="utf-8")
print(len(roster),"portraits in",len(meta),"regions")
