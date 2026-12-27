"""Build the local evidence index from reports that completed without an assertion."""
import json
from html import escape
from pathlib import Path

root=Path('qa/evidence/july-overhaul')
days=json.loads(Path('docs/level-catalog.json').read_text(encoding='utf8'))['days']
titles={item['id']:item['title'] for date,day in days.items() if date.startswith('07')
        for item in day['chapters']+day['dailyModes']}
cards=[]
for file in sorted(root.glob('07*.json')):
    name=file.stem
    code=name.removesuffix('-fast').removesuffix('-en').removesuffix('-mobile').removesuffix('-alternate')
    data=json.loads(file.read_text(encoding='utf8'))
    run=data['run']
    if isinstance(run,list):
        result='三段完成' if run[0]=='finale' else f'交换 {run[2]} 次，到第 {run[1]+1} 段'
    elif 'served' in run:
        result=f"处理 {run['served']} 批"
    else:
        result=f"完成 {len(run['progress'])} 步"
    pictures=[]
    for k,label in [('play','出生点'),('low','低机位'),('far','远景'),('phone','竖屏'),('finish','收尾')]:
        src=f'{name}-{k}.jpg'
        if (root/src).exists():
            pictures.append(f'<a href="{src}"><img loading="lazy" alt="{label}" src="{src}">{label}</a>')
    if not pictures:
        continue
    cards.append(f'<article><h2>{escape(titles[code])}</h2><p>{code} · {result} · <a href="{file.name}">运行记录</a></p>'
                 +'<section>'+''.join(pictures)+'</section></article>')
doc='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>盛夏手帐 · 七月实机抽查</title>
<style>body{background:#f5ebd5;color:#392c24;font:16px/1.6 system-ui;margin:4vw auto;max-width:1200px;padding:0 2vw}
h1,h2{font-family:serif;color:#16524a;margin-bottom:0}article{background:#fffaf0;border:1px solid #c7b99d;border-radius:6px;margin:24px 0;padding:0 2vw 2vw}
p{margin:4px 0 14px}section{display:flex;flex-wrap:wrap;gap:14px}a{color:#8a3c24;text-decoration:none}img{display:block;height:clamp(130px,15vw,200px);max-width:88vw;object-fit:contain;border-radius:4px}
</style><h1>盛夏手帐 · 七月实机抽查</h1>
<p>独立无头 Chrome，已禁用指针锁。横屏键盘 F1 和竖屏触控帮助均已开合。点图查看原尺寸。竖屏为模拟视口。</p>'''
(root/'index.html').write_text(doc+''.join(cards)+'</html>',encoding='utf8')
