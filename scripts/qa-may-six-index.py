"""Build a portable, offline contact sheet with one row per date."""
from pathlib import Path
from html import escape
import json
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/may-six'
days=json.loads((root/'docs/level-catalog.json').read_text('utf8'))['days']
parts=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>凝露港 · 五月试玩手帐</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:24px;max-width:1450px;color:#493427;background:#f4eddc;font:16px/1.55 Georgia,SimSun,serif}h1{margin:4px 0;color:#235a50}p{margin:0 0 20px}nav{display:flex;gap:5px;flex-wrap:wrap;position:sticky;top:0;background:#f4eddced;padding:10px 0}
a{color:#215f57;text-underline-offset:4px}nav a{width:33px;text-align:center;border:1px solid #93765366;border-radius:3px;text-decoration:none;background:#fff9ed}
h2{font-size:19px;margin:24px 0 8px;scroll-margin-top:140px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
article{padding:9px;background:#fffaf1;border:1px solid #957b5655;box-shadow:1px 2px 4px #44280912;border-radius:4px 9px 5px 6px}img{width:100%;aspect-ratio:108/68;object-fit:cover}b{font-size:13px;color:#9d4831;margin-right:7px}small{display:block;color:#82654f;padding-top:4px}
@media(max-width:830px){section{grid-template-columns:repeat(2,1fr)}}@media(max-width:530px){body{padding:9px}section{grid-template-columns:1fr}h2{scroll-margin-top:190px}}
</style>
<h1>凝露港 · 五月试玩手帐</h1><p>点击关名进入本地试玩，点击实机图放大。标有「通关」的入口已检查结尾和存档。其他截图记录进场与帮助。</p><nav>''']
parts.extend(f'<a href="#d{i}">{i}</a>' for i in range(1,32))
parts.append('</nav>')
for i in range(1,32):
 day=f'05{i:02}'
 d=days[day]
 parts.append(f'<h2 id="d{i}">5 月 {i} 日　<a href="http://127.0.0.1:5180/?date={day}">从港口出发</a></h2><section>')
 for label,entry in zip(['一 · 故事','二 · 能力','三 · 塔防','四 · 三消','五 · 分身','六 · 动作'],d['chapters']+d['dailyModes']):
  key=entry['id']
  title=escape(entry['title'])
  file=out/(key+'.json')
  won=file.exists() and json.loads(file.read_text('utf8')).get('won',False)
  parts.append('<article>')
  if (out/(key+'-play.jpg')).exists():
   parts.append(f'<a href="{key}-play.jpg"><img loading="lazy" alt="{title}" src="{key}-play.jpg"></a>')
  parts.append(f'<b>{label}</b><a href="http://127.0.0.1:5180/{entry["playPath"]}">{title}</a><small>')
  if won:parts.append('✓ 通关　')
  for slug,caption in [('low','低机位'),('far','远景'),('phone','竖屏'),('wide','横屏'),('touch-help','触屏帮助'),('help','F1'),('middle','途中'),('finish','特写'),('done','结尾'),('en-practice-play','English'),('en-practice-touch-help','Help')]:
   name=key+'-'+slug+'.jpg'
   if (out/name).exists():parts.append(f'<a href="{name}">{caption}</a>　')
  parts.append('</small></article>')
 parts.append('</section>')
parts.append('</html>')
(out/'index.html').write_text('\n'.join(parts),encoding='utf8')
