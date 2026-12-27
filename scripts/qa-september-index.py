"""Make a standalone launch page from the same ids used by the harbour."""
from html import escape
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/september-overhaul'
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
page=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>凝露港 · 九月手帐</title><style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1220px;padding:4vw;color:#483426;background:#faf2dd;font:16px/1.6 system-ui}
h1,h2{font-family:Georgia,"Songti SC",serif}header small,h2{color:#196656;letter-spacing:.08em}h1{margin:.1em 0}
nav,section{display:grid;grid-template-columns:repeat(auto-fit,minmax(134px,1fr));gap:10px}
nav{grid-template-columns:repeat(auto-fit,minmax(42px,1fr));position:sticky;top:0;z-index:2;background:#faf2dded;padding:12px 0;gap:4px}
a{color:inherit;text-decoration:none;background:#fffaf0;border:1px solid #bca57b;border-radius:6px 13px 6px 8px;box-shadow:0 3px #b6996038;padding:10px}
a:hover,a:focus-visible{background:#e4f4ec;outline:2px solid #196656}
nav a{text-align:center;padding:3px}h2{margin:1.4em 0 .4em;scroll-margin-top:155px}
b{display:block;font-size:13px;color:#a4422e;border-bottom:1px dashed #c5ab85;margin-bottom:7px;padding-bottom:5px}
@media(min-width:1000px){section{grid-template-columns:repeat(6,1fr)}}
@media(max-width:620px){nav{position:static}}
</style><header><small>凝露港　／　秋日立体手帐</small><h1>九月的六扇门</h1>
<p>点日期翻页。点「前往」走近，再点一次做动作。塔防先点「推荐布防」，三消依次点 ①、②。按 F1 随时查攻略。</p></header><nav>''']
page.extend(f'<a href="#d{i}">{i}</a>' for i in range(1,31))
page.append('</nav>')
for i in range(1,31):
    data=catalog[f'09{i:02}']
    page.append(f'<h2 id="d{i}">9 月 {i} 日</h2><section>')
    for n,(gate,item) in enumerate(zip(['历史','能力','塔防','三消','分身','冒险'],data['chapters']+data['dailyModes'],strict=True),1):
        page.append(f'<a href="http://127.0.0.1:29779/{item["playPath"]}"><b>{n}　{gate} ・ {item["year"]}</b>{escape(item["title"])}</a>')
    page.append('</section>')
page.append('</html>')
(out/'index.html').write_text('\n'.join(page),encoding='utf8')
