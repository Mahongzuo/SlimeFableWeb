"""Collate browser evidence from separate January batches, keyed by stable level id."""
import html,json,os,re
from pathlib import Path

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul/clarity'
base=os.getenv('JAN_BASE','http://127.0.0.1:5180').rstrip('/')
def read(path):
 return path.read_text(encoding='utf-8-sig',errors='replace') if path.is_file() else ''
def logs(prefix):
 return '\n'.join(read(p) for p in out.glob(prefix+'*.log'))
days=json.loads(read(root/'docs/level-catalog.json'))['days']
ids={c['id'] for d in days if d.startswith('01') for c in days[d]['chapters']+days[d]['dailyModes']}
assert len(ids)==190
steps=set(re.findall(r'^(01[\w-]+) WON','\n'.join(logs(group) for group in ('steps','day1','relay')),re.M))
modes=set(re.findall(r"^(01\d\d-(?:defense|match)) .*?-daily-wins",logs('modes'),re.M))
casts={d+'-skirmish' for d in days if d.startswith('01') and 'daily passed' in read(out/(d+'-cast.log'))}
first=logs('day1')+'\n'+logs('firstretry')
special={'0101-'+id for k,id in [('book','1823'),('seal','1864'),('skirmish','skirmish'),('rpg','rpg')] if re.search('^'+k+' 0$',first,re.M)}
wins=steps|modes|casts|special
ui={}
for id in ids:
 report=read(out/(id+'.json'))
 if report and all((out/(id+'-'+view+'.jpg')).is_file() for view in ('play','phone')):
  data=json.loads(report)
  if data.get('particles',0)>0:ui[id]=data
summary={'entries':len(ids),'help':len(ui),'deformed':sum(r.get('flat',0)>.5 for r in ui.values()),'wins':len(wins & ids),'missingHelp':sorted(ids-ui.keys()),'missingWins':sorted(ids-wins)}
print(summary)
(out/'coverage.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
doc=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>一月 · 六门试玩手帐</title>
<style>
body{margin:24px;color:#493021;background:#f5ead4;font:15px/1.6 system-ui}h1{font: bold 30px serif}a{color:#155b53;text-decoration:none}a:hover{text-decoration:underline}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}article{background:#fffaf0;padding:10px;border-radius:4px;box-shadow:0 2px 5px #5d362425}
img{width:100%;aspect-ratio:1024/660;display:block;margin:6px 0}small{display:block;color:#8f422d}h2{border-bottom:1px dashed #b99a6c;padding-top:12px}nav a{margin-right:14px;display:inline-block}
</style><h1>一月 · 六门试玩手帐</h1>''',
 f'<p>横竖屏帮助 {len(ui)} / 190　·　分批通关 {len(wins & ids)} / 190　·　点标题试玩，点截图查看原图。脚本记录供核对，画面与手感以实际试玩为准。</p>',
 '<nav>'+''.join(f'<a href="#d{i}">{i:02}</a>' for i in range(1,32))+'</nav>']
seen=set()
for line in read(root/'docs/days/january-overhaul.md').splitlines():
 if not line.startswith('|[01'):continue
 day=int(line[4:6])
 doc.append(f'<h2 id="d{day}">一月 {day} 日</h2><main>')
 for gate,col in enumerate(line.split('|')[2:-1],1):
  for title,url,id in re.findall(r'\[([^\]]+)\]\((http://127.0.0.1:5180/level.html\?id=([\w-]+))\)',col):
   assert id in ids and id not in seen
   seen.add(id)
   url=base+'/level.html?id='+id
   doc.append(f'<article><small>{gate} 号门　{id}　{"已通关" if id in wins else "待复核"}</small><a href="{url}"><b>{html.escape(title)}</b></a>')
   if id in ui:doc.append(f'<a href="{id}-play.jpg"><img loading="lazy" alt="{id}" src="{id}-play.jpg"></a>')
   if id=='0116-1605' and (out/'paper.jpg').exists():
    doc.append('<a href="paper.jpg">分身留印与纸燕</a>　<a href="help.jpg">完整走法</a>　')
   for suffix,name in [('phone','竖屏'),('landscape','手机横屏'),('low','低机位'),('far','远景'),('ending','收尾'),('en-play','英文')]:
    file=id+'-'+suffix+'.jpg'
    if (out/file).exists():doc.append(f'<a href="{file}">{name}</a>　')
   doc.append('</article>')
 doc.append('</main>')
assert seen==ids,ids-seen
(out/'index.html').write_text('\n'.join(doc)+'</html>',encoding='utf8')
if summary['missingWins'] or summary['missingHelp']:raise SystemExit(1)
