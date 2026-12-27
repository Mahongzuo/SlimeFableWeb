"""Build the local play index and check which runs have browser evidence."""
import json,html,re,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/august-journal'
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
rows=[]
base='http://127.0.0.1:5386/'
wins=set()
for fn in ['play','plays','replay','street','final','extras','summer-play']:
 f=out/(fn+'.log')
 if f.exists():
  wins.update(re.findall(r"^(08\d\d-\w+) OK .*'cleared': True",f.read_text(encoding='utf8',errors='replace'),re.M))
for day,d in days.items():
 if not day.startswith('08'):continue
 gates=d['chapters'][:2]+sorted([m for m in d['dailyModes'] if m['gateSlot']>=3],key=lambda m:m['gateSlot'])
 for i,c in enumerate(gates):
  code=c['id']
  report=out/(code+'.json')
  ok=report.is_file() and json.loads(report.read_text(encoding='utf8'))['help']
  rows.append(dict(day=day,gate=i+1,id=code,title=c['title'],help=ok,won=code in wins))
assert len(rows)==186 and len({r['id'] for r in rows})==186
(out/'checks.json').write_text(json.dumps(rows,indent=1,ensure_ascii=False),encoding='utf8')
print('entries',len(rows),'help',sum(r['help'] for r in rows),'wins',len(wins))
print('missing',[r['id'] for r in rows if not r['help']])
web="""<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>八月 · 盛夏手帐</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1380px;background:#fbf2de;color:#332e25;padding:24px 4vw 64px;font:16px/1.55 system-ui}header{border-bottom:3px double #956e49;padding:0 0 22px}h1{font:900 34px Georgia,serif;margin:8px 0;color:#165e53}nav{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}select{background:#fff8e7;color:#25473d;font:inherit;padding:6px 14px;border-radius:7px;border:1px solid #967649}section{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(315px,100%),1fr))}a{color:#13574f;text-decoration:none}article{border:1px solid #c6ac80;background:#fffbec;padding:14px;border-radius:4px 12px;box-shadow:0 3px #cebda455}small{color:#916643}strong{display:block;font:800 19px/1.65 Georgia,serif;margin:5px 0}a:hover strong{text-decoration:underline}img{width:100%;border-radius:6px;display:block}article a+a{font-size:13px;margin-right:8px}footer{border-top:1px solid #decea9;margin-top:9px;padding-top:6px;color:#897960;font-size:13px}</style>
<header><small>凝露港　 /　 08　 /　 每日六门</small><h1>盛夏手帐</h1>点标题试玩。场内点「前往」，走到后再点同一标记。按 F1 查看当前动作和完整走法。<br>塔防先点推荐布防，三消依次点 ① 和 ②。8 月 15 日送报可按 T。<br><small>本地生产构建 · 检查记录汇总不同构建轮次。画面、手感和真机表现待玩家试玩。</small></header>
<nav><select id="date"><option value="">全部日期</option>"""
web+=''.join(f'<option value="08{i:02}">8 月 {i} 日</option>' for i in range(1,32))
names=['历史','能力','塔防','三消','分身','陪练']
web+='</select><select id="gate"><option value="">全部玩法</option>'+''.join(f'<option value="{i+1}">{v}</option>' for i,v in enumerate(names))+'</select></nav><section>'
for r in rows:
 d,g,code=r['day'],r['gate'],r['id']
 web+=f'<article data-date="{d}" data-gate="{g}"><small>8 月 {int(d[2:])} 日　 /　 {g} · {names[g-1]}</small><a href="{base}level.html?id={code}" target="_blank"><strong>{html.escape(r["title"])} ↗</strong></a>'
 if (out/(code+'-play.jpg')).is_file():
  web+=f'<a href="{code}-play.jpg"><img loading="lazy" src="{code}-play.jpg" alt="开场"></a>'
  for kind,label in [('portrait','竖屏'),('low','低机位'),('far','远景'),('end','结尾')]:
   if (out/(code+'-'+kind+'.jpg')).is_file():web+=f'<a href="{code}-{kind}.jpg">{label}</a>'
 web+='<footer>'+('横竖屏帮助通过' if r['help'] else '待检查帮助')+('　·　已跑通结尾' if r['won'] else '')+'</footer></article>'
web+='''</section><script>
document.addEventListener("change",()=>{for(const card of document.querySelectorAll("article"))card.hidden=[...document.querySelectorAll("select")].some(s=>s.value && card.dataset[s.id]!==s.value)})
</script></html>'''
(out/'index.html').write_text(web,encoding='utf8')
if (out/'summer/level.html').exists():
 gallery=out/'summer/august'
 gallery.mkdir(exist_ok=True)
 for photo in set(re.findall(r'(08[\w-]+\.jpg)',web)):
  shutil.copyfile(out/photo,gallery/photo)
 (gallery/'index.html').write_text(web.replace(base,'../'),encoding='utf8')

