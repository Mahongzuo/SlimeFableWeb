"""Generate a local play directory from the catalog, with evidence only where it exists."""
import json, sys
from pathlib import Path
from html import escape
root=Path(__file__).resolve().parents[1]
folder=root/'qa/evidence/june-overhaul'
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5268'
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf-8'))['days']
file=root/'docs/days/june-overhaul.md'
intro=file.read_text(encoding='utf-8').split('## 逐日试玩')[0].rstrip()
records=[]; rows=[]
names=['首章','能力','塔防','三消','分身','对练']
doc=[intro,'','## 逐日试玩','', '| 日期 | '+' | '.join(names)+' |','|---|'+'---|'*6]
for i in range(1,31):
    day=f'06{i:02}'; page=catalog[day]; items=[x for x in page['chapters']+page['dailyModes'] if x['playPath']]
    assert len(items)==6
    headings=[f'[{i} 日]({base}/?date={day})']; cells=[]
    for gate,item in enumerate(items,1):
        id=item['id']; name=escape(item['title']); url=base+'/'+item['playPath']
        headings.append(f'[{name}]({url})')
        evidence=folder/(id+'.json')
        data=json.loads(evidence.read_text(encoding='utf8')) if evidence.exists() else {}
        english=folder/(id+'-en.json')
        en=json.loads(english.read_text(encoding='utf8')) if english.exists() else {}
        records.append(dict(id=id,gate=gate,url=url,model=data.get('model',en.get('model')),help=bool(data or en),complete=data.get('complete',False) or en.get('complete',False)))
        shots=''.join(f'<a class="shot" href="{id}-{s}.jpg">{label}</a>' for s,label in [('play','开场'),('phone','竖屏'),('low','低角'),('far','远景'),('finish','收尾')] if data and (folder/f'{id}-{s}.jpg').exists())
        shots+=''.join(f'<a class="shot" href="{id}-en-{s}.jpg">{label}</a>' for s,label in [('play','EN'),('phone','EN 竖屏'),('finish','EN 收尾')] if en and (folder/f'{id}-en-{s}.jpg').exists())
        cells.append(f'<td><a href="{url}">{name}</a><div>{shots}</div></td>')
    rows.append(f'<tr><th>{i:02}</th>'+''.join(cells)+'</tr>')
    doc.append('| '+' | '.join(headings)+' |')
assert len(set(row['id'] for row in records))==180
file.write_text('\n'.join(doc)+'\n',encoding='utf8')
body="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>初夏手帐 · 六月六门</title><style>
body{margin:4vw;background:#fbf4e5;color:#45362e;font:16px/1.6 system-ui}h1{font:800 34px serif;color:#225e55}
table{min-width:960px;width:100%;border-collapse:collapse;table-layout:fixed}th,td{border-top:1px solid #9566474f;padding:12px 7px;vertical-align:top}th{color:#9c442e}th:first-child{width:35px}
a{color:#215c55;text-decoration:none}a:hover{text-decoration:underline}.shot{color:#9f553c;font-size:13px;margin-right:7px}
section{overflow:auto}thead{background:#f1e2c3}tbody tr:hover{background:#fff9f0}
</style><h1>初夏手帐 · 六月六门</h1><p>点击关名直接试玩。有关卡实测记录的格子可打开对应截图。</p><section><table><thead><tr><th>日</th>"""
body+=''.join(f'<th>{i} · {label}</th>' for i,label in enumerate(names,1))+'</tr></thead><tbody>'+''.join(rows)+'</tbody></table></section></html>'
(folder/'index.html').write_text(body,encoding='utf8')
(folder/'records.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
print(len(records),sum(r['complete'] for r in records))
