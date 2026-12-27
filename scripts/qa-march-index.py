from pathlib import Path
import json,html
repo=Path(__file__).resolve().parents[1]
data=json.loads((repo/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
out=repo/'qa/evidence/march-stages'
out.mkdir(parents=True,exist_ok=True)
doc=['# 三月手帐 · 六门试玩目录','',
'31 天共 186 个主入口。3 月 28 日二号门另保留高尔基章节。链接使用三月独立预览端口 5331。','',
'一、二号门从当前金环开始。点前往，再按标记动作。三号门点推荐布防，每两轮换一段。四号门按 ① ② 换格，遇到箭头按方向消除。五号门分身点亮四靶后，按 X 汇合。六号门选稳守或弹跳，接两拍，中间按当日提示操作。','',
'金环场地的两颗星可选。按 F1 或点右上角帮助看本关走法。塔防、三消与场地关的收尾条件各自写在帮助最后一步。','',
'|日期|一 · 中国|二 · 海外|三 · 塔防|四 · 三消|五 · 分身|六 · 节拍|',
'|---|---|---|---|---|---|---|']
page=['''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>三月手帐</title><style>body{font:16px/1.5 system-ui;margin:4vw;background:#faf3df;color:#422f24}
h1,h2{font-family:Kaiti,serif}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:18px}article{padding:16px;background:#fffcf2;box-shadow:0 3px 9px #6744211c;border-radius:9px}
img{width:100%;border-radius:6px}a{color:#215f57;text-decoration:none}a:hover{text-decoration:underline}p{margin:6px 0}small{display:block;margin-bottom:12px}small a{margin-right:10px}</style>
<h1>三月手帐</h1><p>标题打开本机关卡。图像链接仅列出已留存的浏览器画面。</p><main>''']
def url(x):return 'http://127.0.0.1:5331/'+x['playPath']
def md(x):return '['+x['title']+']('+url(x)+')'
for day,row in data.items():
 if not day.startswith('03'):continue
 first,*rest=row['chapters']
 doc.append('|['+day[2:]+'](http://127.0.0.1:5331/?date='+day+')|'+md(first)+'|'+'<br>'.join(map(md,rest))+'|'+'|'.join(map(md,row['dailyModes']))+'|')
 page.append('<article><h2>3 月 '+str(int(day[2:]))+' 日</h2>')
 for i,item in enumerate(row['chapters']+row['dailyModes']):
  id=item['id'];slot=item.get('gateSlot',min(2,i+1))
  page.append('<p>'+str(slot)+'　<a href="'+url(item)+'">'+html.escape(item['title'])+'</a></p>')
  if (out/(id+'-play.jpg')).exists():
   page.append('<a href="'+id+'-play.jpg"><img loading="lazy" src="'+id+'-play.jpg"></a><small>')
   for k,label in [('low','低角度'),('far','远景'),('middle','中段'),('phone','竖屏'),('wide-help','帮助'),('phone-help','竖屏帮助'),('finish','结尾'),('finish-help','结算帮助'),('en-phone','英文竖屏'),('en-wide-help','英文帮助')]:
    path=id+'-'+k+'.jpg'
    if (out/path).exists():page.append('<a href="'+path+'">'+label+'</a>')
   page.append('</small>')
 page.append('</article>')
page.append('</main>')
(out/'index.html').write_text('\n'.join(page),encoding='utf8')
(repo/'docs/days/march-stages.md').write_text('\n'.join(doc)+'\n',encoding='utf8')
