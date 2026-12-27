"""Build a static, file:// compatible January comparison gallery from local evidence."""
import json,html
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
base='http://127.0.0.1:5180/'
views={'phone':'竖屏','low':'贴地','far':'远景','middle':'中途','boost':'增幅','swap':'换位','last':'机关','finish':'收尾','won':'结算','en-guide':'英文帮助'}
cards=[]
dates=[]
comparisons=0
summary=['# 一月六门试玩索引','','同一格有多个入口时可分别进入。1 月 1 日二号门末尾两项为历史归档。','','|日期|一号门|二号门|三号门|四号门|五号门|六号门|','|---|---|---|---|---|---|---|']
for day in sorted(k for k in catalog if k.startswith('01')):
 row=catalog[day]
 dates.append(f'<option value="{day}">1 月 {int(day[2:])} 日</option>')
 gates=[[] for _ in range(6)]
 for i,e in enumerate(row['chapters']+row['dailyModes']):
  gate=e.get('gateSlot') or min(i+1,2)
  gates[gate-1].append(e)
 for gate,entries in enumerate(gates,1):
  for entry in entries:
   id=entry['id']
   title=html.escape(entry['title'])
   paths=[p for p in [f'../january-full-{id}.jpg',f'../chronicle-{id}-play.jpg'] if (out/p).exists()]
   comparisons+=bool(paths)
   goal=html.escape(entry.get('playerGoal') or entry.get('goal') or '')
   play=id+'-play.jpg'
   assert (out/play).is_file() and (out/(id+'-phone.jpg')).is_file()
   def figure(src,label):
    return f'<a href="{src}" target="_blank"><img loading="lazy" src="{src}" alt="{title} · {label}"><small>{label}</small></a>'
   pictures=''.join(figure(p,'留存旧图') for p in paths)+figure(play,'新版')
   extras=''.join(f'<a target="_blank" href="{id}-{s}.jpg">{name}</a>' for s,name in views.items() if (out/(id+'-'+s+'.jpg')).is_file())
   special={'0101-1864':['jan01-seal-finale'],'0101-1823':['jan01-book-final'],'0101-rpg':['jan01-rpg-goal-left','jan01-rpg-goal-right'],'0101-skirmish':['jan01-skirmish-departure']}
   if gate==5 and '0102'<=day<='0110':
    prefix='newyear-six-' if day<'0106' else 'janweek-six-'
    special[id]=[prefix+id+'-final',prefix+id+'-low']
   for n,stem in enumerate(special.get(id,[])):
    if (out/(stem+'.jpg')).is_file():
     extras+=f'<a target="_blank" href="{stem}.jpg">{["终场","另一视角"][n]}</a>'
   cards.append(f'<article data-day="{day}" data-gate="{gate}" data-old="{int(bool(paths))}"><header><span>1 月 {int(day[2:])} 日　{gate} 号门</span><code>{id}</code></header><h2>{title}</h2><p>{goal}</p><div>{pictures}</div><footer>{extras}<a class="go" target="_blank" href="{base}level.html?id={id}">试玩 ↗</a></footer></article>')
 cells=['<br>'.join(f'[{e["title"]}]({base}level.html?id={e["id"]})' for e in g) for g in gates]
 summary.append(f'|[{day}]({base}?date={day})|'+'|'.join(cells)+'|')
assert len(cards)==190
(root/'docs/days/january-overhaul.md').write_text('\n'.join(summary)+'\n',encoding='utf8')
page="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>凝露港 · 一月六门图集</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1720px;padding:32px 4vw;background:#142338;color:#eff6ef;font:15px/1.6 "Microsoft YaHei",sans-serif}h1{font-size:clamp(24px,4vw,40px);margin:0}p,code{color:#b9ccdb}nav,header,footer{display:flex;align-items:center;gap:10px;flex-wrap:wrap}nav{position:sticky;top:0;z-index:1;background:#142338f5;padding:14px 0}input,select,button{border:1px solid #516781;background:#1b3046;font:inherit;padding:6px 9px;color:white;border-radius:9px;max-width:100%}button{cursor:pointer}main{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(min(408px,100%),1fr))}article{background:#20344b;border-radius:16px;overflow:hidden;max-width:1050px}article[data-old="1"]{grid-column:1/-1}header,footer{padding:16px 20px}header{justify-content:space-between;color:#f0cd89;padding-bottom:0}article p{margin:0 20px 14px;font-size:14px}h2{margin:4px 20px 6px;font-size:19px}a{color:#9de8da;text-decoration:none}a:hover{text-decoration:underline}div{display:flex}div a{flex:1;position:relative}img{width:100%;display:block;aspect-ratio:1024/660;object-fit:contain;background:#0b1828}small,.go{padding:4px 10px;border-radius:9px}small{position:absolute;top:8px;left:8px;background:#102333dc;color:white}.go{margin-left:auto;background:#a5ecda;color:#102333;font-weight:bold}@media(max-width:650px){div{display:block}nav{position:static}}
</style>
<h1>凝露港 · 一月六门</h1><p>31 天　/　190 个入口　/　OLD 个入口有旧图。点击图片看原图。旧图来自不同轮次，机位和进度可能不同。试玩需要本机 5180 服务。</p>
<nav><select id="day" aria-label="日期"><option value="">全月</option>DATES</select>
<select id="gate" aria-label="门号"><option value="">全部门</option>GATES</select><input id="key" type="search" placeholder="搜索名称或编号"><label><input id="old" type="checkbox">只看有对照的关卡</label><button>重置</button><output></output></nav>
<main>CARDS</main><script>
const [day,gate,key,old]=document.querySelectorAll('select,input');
function refresh(){
 let count=0;
 for(const item of document.querySelectorAll('article')){
  const d=item.dataset;
  item.hidden=!!((day.value&&day.value!==d.day)||(gate.value&&gate.value!==d.gate)||(old.checked&&d.old==='0')||!item.textContent.toLowerCase().includes(key.value.trim().toLowerCase()));
  if(!item.hidden)count++;
 }
 document.querySelector('output').textContent=count+' 项';
}
document.querySelector('nav').oninput=refresh;
document.querySelector('button').onclick=()=>{day.value=gate.value=key.value='';old.checked=false;refresh()};
refresh();
</script></html>"""
(out/'index.html').write_text(page.replace('OLD',str(comparisons)).replace('DATES',''.join(dates)).replace('GATES',''.join(f'<option value="{i}">{i} 号门</option>' for i in range(1,7))).replace('CARDS',''.join(cards)),encoding='utf8')
print(len(cards),comparisons)
