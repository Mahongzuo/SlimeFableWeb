"""Render the actual housing meshes on a neutral test lot."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, subprocess
out=Path('qa/evidence/house-workshop')
subprocess.run(['node','scripts/qa-house-workshop-gallery.mjs'],check=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':840,'height':540})
 page.on('pageerror',lambda e:print('ERROR',e,flush=True))
 page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
 page.goto((out/'preview.html').resolve().as_uri())
 samples=[]
 for s in range(6):
  for i in range(6):
   for view in ([0,1,2] if i==1 else [0]):
    result=page.evaluate('a=>sample(...a)',[s,i,view]);samples.append(result)
    page.screenshot(path=out/f'sample-{s}-{i}-{view}.jpg',quality=89)
  print(s,len(samples),flush=True)
 b.close()
(out/'models.json').write_text(json.dumps(samples,indent=2))
names=['江南徽派','北欧木屋','欧式石堡','现代玻璃宅','地中海别墅','奇幻树屋']
html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>自由建房 · 模型试景</title><style>body{background:#f8f2e3;color:#234f4c;margin:5%;font:16px system-ui}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(350px,100%),1fr));gap:16px}img{width:100%;border-radius:10px}figure{margin:0}h2{margin-top:40px}</style><h1>自由建房 · 六种风格</h1>同一套生成器在测试场地渲染。点图查看大图。每组最后两张为第二栋的贴地与远景。'
for s,name in enumerate(names):
 html+='<h2>'+name+'</h2><section>'
 for row in sorted([r for r in samples if r['style']==s],key=lambda r:r['view']):
  d=row['d'];src=f"sample-{s}-{row['i']}-{row['view']}.jpg"
  html+=f"""<figure><a href="{src}"><img src="{src}"></a><figcaption>{d['width']} × {d['depth']} 米 · {d['floors']} 层</figcaption></figure>"""
 html+='</section>'
(out/'index.html').write_text(html,encoding='utf8')
(out/'preview.html').unlink()
