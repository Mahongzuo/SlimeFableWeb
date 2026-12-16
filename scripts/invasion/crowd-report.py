"""Publish the local inspection index only after all formations have measurements."""
import json
from pathlib import Path
from html import escape
root=Path('qa/evidence/encounter')
def load(p):
    return json.loads(p.read_text('utf8'))
import subprocess
labels=subprocess.check_output(['node','--import','tsx','--input-type=module','-e',
    "import {labels} from './src/invasion/species.ts'; console.log(JSON.stringify(Object.fromEntries(Object.entries(labels).map(([k,v])=>[k,v[0]]))))"])
names=json.loads(labels)
places=json.loads(Path('src/invasion/places.ts').read_text('utf8').split('places=')[1].split(' as const')[0])
places['home']=['凝露岛']

broods=json.loads(Path('src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0])
def jit(r):
    return sum(s['flips']+s['rapid']+s['vertical'] for s in r['stats'])
def fmt(n):
    return f'{n:.3f}'
def details(r):
    return ' · '.join(names[n] for n in r['ids'])
field={k:load(root/'final'/(k+'.json')) for k in broods}
pressure=[load(p) for p in sorted((root/'contact').glob('*.json'))]
assert len(field)==95 and len({n for r in field.values() for n in r['ids']})==119
assert len(pressure)==29 and len({r['ids'][0] for r in pressure})==21
for k,r in field.items():
    assert r['ids']==[k,*broods[k]] and r['frames']==510 and (root/'final'/(k+'.jpg')).is_file()
    assert all(s['casts'] for s in r['stats']),k
for r in [*field.values(),*pressure]:
    assert not r['unsafe'] and r['min']>0 and not jit(r),r
print(len(field),len(pressure),'frames',sum(r['frames'] for r in field.values()),sum(r['frames'] for r in pressure))
categories=['凝露群岛','星球','世界地图册','外海','远行访客']
least=min(field.values(),key=lambda r:r['min'])
tight=min(pressure,key=lambda r:r['min'])
for sample in [least,tight]:print(sample['nearest'],sample['min'])
body=f"""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>万灵入侵 · 围攻复测</title>
<style>
*{{box-sizing:border-box}} body{{margin:auto;padding:4vw;max-width:1480px;background:#0a191e;color:#f7efdb;font:15px/1.7 system-ui,sans-serif}}
header{{background:linear-gradient(115deg,#173435,#1d2831);border-top:2px solid #c4a76c;padding:24px 4%;border-radius:12px}}
h1,h2{{font-family:serif;letter-spacing:.07em;margin:8px 0}}h1{{font-size:clamp(27px,4vw,48px)}}h2{{margin-top:34px}}
p{{max-width:78ch;color:#c0d4d4}}b{{color:#f5d498}}a{{color:#95e0ce;text-decoration:none}}a:hover{{color:white}}
nav{{display:flex;gap:14px;flex-wrap:wrap;padding:14px 0}}section{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:16px}}
article{{background:#152b31;border-radius:10px;overflow:hidden}}article div{{padding:10px 16px 16px}}img{{width:100%;display:block;aspect-ratio:896/544}}
small{{display:block;color:#b9d5d6;font-variant-numeric:tabular-nums}}table{{width:100%;text-align:left;border-collapse:collapse}}td,th{{padding:7px 10px;border-bottom:1px solid #335057}}
</style>
<header><b>史莱姆物语　/　实机检查　·　2026.12.12</b><h1>万灵入侵 · 贴身围攻</h1>
<b>95 组阵容　 /　 119 种魔物　 /　 48,450 帧</b>
<p>在各自地形中启动入侵，脚本控制贴近、绕行、击退和阶段切换。每组采样 510 帧，按每秒 30 次推进战斗。下方截图记录开场交手，点击可看大图。另有 {len(pressure)} 轮贴边压测。</p>
<p>按实际骨骼姿态计算两只怪物投影之间的间隙。正值说明这一帧两者分离。所有阵容中最小的分离间隙为 {fmt(least['min'])} 米。连续反向折返、短时动作切回和连续上下跳变均未触发。采样仅覆盖本次路线与动作，不能排除其他机位的视觉遮挡或所有帧间接触。</p><a href="close-combat.mp4">观看凝露岛三组实机演示 · 15 秒，无声 ↗</a></header>
<nav>""" + ''.join(f'<a href="#g{i}">{n}</a>' for i,n in enumerate(categories))+'<a href="#press">贴边压测</a></nav>'
for i,(start,end) in enumerate([(0,6),(6,36),(36,76),(76,79),(79,95)]):
    body+=f'<h2 id="g{i}">{categories[i]} · {end-start}</h2><section>'
    for k in list(field)[start:end]:
        r=field[k]
        body+=f"""<article><a href="final/{k}.jpg"><img loading="lazy" alt="{escape(names[k])}" src="final/{k}.jpg"></a>
        <div><small>{places[r["place"]][0]}</small><b>{details(r)}</b><small>最小分离间隙 {fmt(r['min'])} 米　·　抖动 {jit(r)} 次</small>
        <a href="final/{k}.json">查看记录 ↗</a></div></article>"""
    body+='</section>'
body+='<h2 id="press">贴边压测</h2><p>额外使用凝露岛同一处场地，把小怪分置于主怪的前后或两侧，距离设在占地边界。依次触发重击、元素技能、终极技和第二段攻击。每轮 10 秒。</p><table><tr><th>主怪</th><th>采样帧率</th><th>分离间隙</th><th>抖动</th></tr>'
for r in pressure:
    k=r['ids'][0]
    hz=r['hz']
    body+=f"""<tr><td><a href="contact/{k}-{hz}.json">{names[k]}</a></td><td>{hz}</td><td>{fmt(r['min'])} 米</td><td>{jit(r)}</td></tr>"""
(root/'index.html').write_text(body+'</table></html>',encoding='utf8')
